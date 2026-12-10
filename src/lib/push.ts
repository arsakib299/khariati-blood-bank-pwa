"use client";

import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore/lite";
import { getDb } from "./firebase";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

/** Registers the service worker (no caching in development) */
export function registerSW() {
  const url = process.env.NODE_ENV === "development" ? "/sw.js?dev=1" : "/sw.js";
  return navigator.serviceWorker.register(url, { scope: "/", updateViaCache: "none" });
}

export type PushState = "unsupported" | "ios-not-installed" | "blocked" | "off" | "on";

export function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export async function getPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!supported) return isIos() && !isStandalone() ? "ios-not-installed" : "unsupported";
  if (!VAPID) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

function urlB64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const OFF_KEY = "kbb-push-off";
/** The person turned alerts off themselves — don't ask again */
export const pushTurnedOff = () => typeof localStorage !== "undefined" && localStorage.getItem(OFF_KEY) === "1";

/** Turn alerts off on this phone */
export async function disablePush(): Promise<PushState> {
  localStorage.setItem(OFF_KEY, "1");
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      const id = await sha256(sub.endpoint);
      await deleteDoc(doc(getDb(), "pushSubs", id)).catch(() => {});
      await sub.unsubscribe();
    }
  } catch {
    /* ignore */
  }
  return "off";
}

/** Ask permission, subscribe, and save the subscription for this user */
export async function enablePush(uid: string): Promise<PushState> {
  localStorage.removeItem(OFF_KEY);
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "blocked" : "off";
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await registerSW());
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlB64ToUint8Array(VAPID),
    });
  }
  await syncSubscription(uid, sub);
  return "on";
}

/** On app open: keep alerts linked to this user. If the phone already allowed alerts, turn them on silently. */
export async function syncPush(uid: string) {
  try {
    if (!("serviceWorker" in navigator) || !("Notification" in window) || Notification.permission !== "granted" || pushTurnedOff()) return;
    const reg = (await navigator.serviceWorker.getRegistration()) ?? (await registerSW());
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && VAPID) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(VAPID) });
    if (sub) await syncSubscription(uid, sub);
  } catch {
    /* ignore */
  }
}

async function syncSubscription(uid: string, sub: PushSubscription) {
  const json = sub.toJSON();
  const id = await sha256(json.endpoint || "");
  await setDoc(doc(getDb(), "pushSubs", id), {
    uid,
    endpoint: json.endpoint,
    keys: json.keys,
    updatedAt: serverTimestamp(),
  });
}
