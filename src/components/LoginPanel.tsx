"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";
import { normalizePhone, saveOwnDonor } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { DonorForm } from "./DonorForm";
import { Busy, Field, Notice, PasswordInput } from "./ui";
import { Logo } from "./Icons";

function GoogleButton({ label }: { label: string }) {
  const { t } = useI18n();
  const { loginGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          setErr("");
          setBusy(true);
          try {
            await loginGoogle();
          } catch (e) {
            console.error(e);
            setErr(t("somethingWrong"));
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
        className="btn btn-outline w-full py-3 text-[15px]"
      >
        <Busy on={busy}>
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          {label}
        </Busy>
      </button>
      {err && <Notice tone="error">{err}</Notice>}
    </>
  );
}

function Divider() {
  const { t } = useI18n();
  return (
    <div className="my-1 flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-line" /> {t("or")} <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** Phone + password form. mode "login" or "quick" (create account with just number) */
function PhoneForm({ mode }: { mode: "login" | "quick" }) {
  const { t } = useI18n();
  const { loginPhone, registerPhone } = useAuth();
  const [phone, setPhone] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const p = normalizePhone(phone);
    if (!p) return setErr(t("invalidPhone"));
    if (pw.length < 6) return setErr(t("weakPassword"));
    setBusy(true);
    try {
      if (mode === "login") await loginPhone(p, pw);
      else await registerPhone(p, pw);
    } catch (e) {
      const code = (e as { code?: string }).code || "";
      if (code === "auth/email-already-in-use") setErr(t("alreadyRegistered"));
      else if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(code)) setErr(t("wrongPassword"));
      else if (code === "auth/too-many-requests") setErr(t("somethingWrong"));
      else {
        console.error(e);
        setErr(t("somethingWrong"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3">
      <Field label={t("phone")}>
        <input className="input tabular-nums" inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="username" />
      </Field>
      <Field label={t("password")}>
        <PasswordInput value={pw} onChange={setPw} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        {mode === "quick" && <span className="mt-1 block text-xs text-muted">{t("passwordHint")}</span>}
      </Field>
      {err && <Notice tone="error">{err}</Notice>}
      <button className="btn btn-primary py-3" disabled={busy}>
        <Busy on={busy}>{mode === "login" ? t("loginBtn") : t("quickAccount")}</Busy>
      </button>
      {mode === "login" && (
        <Link href="/forgot-password" className="text-center text-sm font-semibold text-muted underline underline-offset-4 hover:text-blood">
          {t("forgotLink")}
        </Link>
      )}
    </form>
  );
}

function Header({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-5 flex flex-col items-center text-center">
      <Logo size={52} />
      <h2 className="mt-3 text-xl font-bold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">{sub}</p>
    </div>
  );
}

/**
 * For pages that only need a login (ask for blood, oxygen, grave).
 * People who are not donors can create an account with just number + password.
 */
export function LoginPanel({ subtitle }: { subtitle?: string }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"login" | "quick">("login");
  return (
    <div className="card mx-auto w-full max-w-md p-5 sm:p-7">
      <Header title={t("loginTitle")} sub={subtitle || t("loginSub")} />
      <div className="grid grid-cols-1 gap-3">
        <PhoneForm key={mode} mode={mode} />
        <button type="button" onClick={() => setMode(mode === "login" ? "quick" : "login")} className="text-sm font-semibold text-blood">
          {mode === "login" ? t("noAccount") : t("haveAccount")}
        </button>
        <Divider />
        <GoogleButton label={t("google")} />
        <Link href="/profile" className="mt-2 flex items-center gap-3 rounded-2xl border border-dashed border-blood/50 bg-blood-soft/60 p-3.5 transition hover:border-blood">
          <span className="text-2xl">🩸</span>
          <span className="flex-1 text-[14.5px] font-semibold text-blood-dark">{t("wantDonate")}</span>
        </Link>
      </div>
    </div>
  );
}

/**
 * Profile page when logged out: register as a donor (all details at once) or log in.
 * onBusy keeps this panel on screen while the new account's details are being saved.
 */
export function JoinPanel({ onBusy }: { onBusy: (b: boolean) => void }) {
  const { t } = useI18n();
  const { registerPhone, refreshDonor } = useAuth();
  const [tab, setTab] = useState<"register" | "login">("register");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- /profile?login=1 opens the login tab
    if (new URLSearchParams(location.search).get("login")) setTab("login");
  }, []);

  return (
    <div className="card mx-auto w-full max-w-2xl p-5 sm:p-7">
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-line/60 p-1">
        {(
          [
            ["register", t("tabRegister")],
            ["login", t("tabLogin")],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-xl py-2.5 text-[15px] font-semibold transition ${tab === k ? "bg-white text-blood shadow-sm" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "register" ? (
        <>
          <Header title={t("registerTitle")} sub={t("registerSub")} />
          <DonorForm
            withPassword
            submitLabel={t("registerBtn")}
            onSubmit={async (input, { password }) => {
              onBusy(true);
              try {
                const uid = await registerPhone(input.phone, password);
                await saveOwnDonor(uid, input, null);
                await refreshDonor();
              } finally {
                onBusy(false);
              }
            }}
          />
          <div className="mt-5 grid grid-cols-1 gap-3">
            <Divider />
            <GoogleButton label={t("google")} />
          </div>
        </>
      ) : (
        <>
          <Header title={t("loginTitle")} sub={t("loginSub")} />
          <div className="mx-auto grid w-full max-w-md grid-cols-1 gap-3">
            <PhoneForm mode="login" />
            <Divider />
            <GoogleButton label={t("google")} />
          </div>
        </>
      )}
    </div>
  );
}
