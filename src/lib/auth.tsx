"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { firebaseReady, getFbAuth, SUPER_ADMIN_EMAIL } from "./firebase";
import { checkAdmin, getDonor, type Donor } from "./data";

import { emailToPhone, phoneToEmail } from "./phoneEmail";
import { isStandalone } from "./push";

// Set just before going to Google, so the result is picked up when the app opens again
const REDIRECT_KEY = "kbb-google-redirect";
const markRedirect = () => localStorage.setItem(REDIRECT_KEY, String(Date.now()));
const cameFromRedirect = () => {
  const t = Number(localStorage.getItem(REDIRECT_KEY) || 0);
  localStorage.removeItem(REDIRECT_KEY);
  sessionStorage.removeItem(REDIRECT_KEY); // older versions used sessionStorage
  return Date.now() - t < 15 * 60 * 1000;
};
export { emailToPhone, phoneToEmail };

type AuthCtx = {
  ready: boolean;
  user: User | null; // real (non-anonymous) account
  anyUid: string | null; // also includes the hidden anonymous account
  donor: Donor | null;
  isAdmin: boolean;
  isSuper: boolean;
  refreshDonor: () => Promise<void>;
  loginGoogle: () => Promise<void>;
  loginPhone: (phone: string, password: string) => Promise<void>;
  registerPhone: (phone: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  /** Signs in silently (anonymous) if nobody is logged in; returns the uid */
  ensureUid: () => Promise<{ uid: string; token: string }>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!firebaseReady);
  const [user, setUser] = useState<User | null>(null);
  const [anyUid, setAnyUid] = useState<string | null>(null);
  const [donor, setDonor] = useState<Donor | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  // Ignore stale donor loads (e.g. right after registering)
  const seq = useRef(0);

  const isSuper = Boolean(
    user?.email && user.emailVerified && SUPER_ADMIN_EMAIL && user.email.toLowerCase() === SUPER_ADMIN_EMAIL,
  );

  useEffect(() => {
    if (!firebaseReady) return;
    const auth = getFbAuth();
    // Only when coming back from a Google redirect login (otherwise this would load extra Google files on every visit)
    // Back from Google: wait for that login to finish before showing the page (no flash of the login form)
    let waiting = cameFromRedirect();
    let last: { done: boolean } = { done: false };
    if (waiting) {
      getRedirectResult(auth, browserPopupRedirectResolver)
        .catch(() => {})
        .finally(() => {
          waiting = false;
          if (last.done) setReady(true);
        });
    }
    return onAuthStateChanged(auth, async (raw) => {
      setAnyUid(raw?.uid ?? null);
      // A hidden anonymous account (used for oxygen/grave requests) does not count as logged in
      const u = raw && !raw.isAnonymous ? raw : null;
      setUser(u);
      const my = ++seq.current;
      if (u) {
        const [d, a] = await Promise.all([getDonor(u.uid).catch(() => null), checkAdmin(u.uid)]);
        if (my === seq.current) setDonor(d);
        setIsAdmin(a);
      } else {
        setDonor(null);
        setIsAdmin(false);
      }
      last = { done: true };
      if (!waiting || u) setReady(true);
    });
  }, []);

  const refreshDonor = useCallback(async () => {
    const u = getFbAuth().currentUser;
    if (!u) return;
    const my = ++seq.current;
    const d = await getDonor(u.uid);
    if (my === seq.current) setDonor(d);
  }, []);

  const loginGoogle = useCallback(async () => {
    const auth = getFbAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    // Installed app (home screen): a popup cannot talk back to the app on iPhone, so go to Google and come back
    if (isStandalone()) {
      markRedirect();
      await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
      return;
    }
    try {
      await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    } catch (e: unknown) {
      const code = (e as { code?: string }).code || "";
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        markRedirect();
        await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
      } else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        throw e;
      }
    }
  }, []);

  const loginPhone = useCallback(async (phone: string, password: string) => {
    await signInWithEmailAndPassword(getFbAuth(), phoneToEmail(phone), password);
  }, []);

  const registerPhone = useCallback(async (phone: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(getFbAuth(), phoneToEmail(phone), password);
    return cred.user.uid;
  }, []);

  const ensureUid = useCallback(async () => {
    const auth = getFbAuth();
    const u = auth.currentUser ?? (await signInAnonymously(auth)).user;
    return { uid: u.uid, token: await u.getIdToken() };
  }, []);

  const logout = useCallback(async () => {
    await signOut(getFbAuth());
  }, []);

  return (
    <Ctx.Provider
      value={{
        ready,
        user,
        anyUid,
        donor,
        isAdmin: isAdmin || isSuper,
        isSuper,
        refreshDonor,
        loginGoogle,
        loginPhone,
        registerPhone,
        logout,
        ensureUid,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}
