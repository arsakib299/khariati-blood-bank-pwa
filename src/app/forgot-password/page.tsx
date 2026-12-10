"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SITE } from "@/config/site";
import { createPasswordReset, normalizePhone, resetApi, watchPasswordReset, type PasswordReset } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { enablePush, getPushState, type PushState } from "@/lib/push";
import { firebaseReady } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { Busy, Field, Notice, PasswordInput, Spinner, WhatsAppLink } from "@/components/ui";
import { IconBell, IconDrop, Logo } from "@/components/Icons";
import { fmtPhone } from "@/components/ContactRow";

const KEY = "kbb-reset-id";

export default function ForgotPasswordPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const { ready, ensureUid, anyUid } = useAuth();
  const [resetId, setResetId] = useState<string | null>(null);
  const [reset, setReset] = useState<PasswordReset | null | undefined>(undefined);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read saved request id once
    setResetId(localStorage.getItem(KEY));
  }, []);

  // Saved request but the phone's hidden session is gone → start again
  useEffect(() => {
     
    if (ready && resetId && !anyUid) clearRequest();
  }, [ready, resetId, anyUid]);

  // Live status of my request (changes by itself when an admin approves)
  useEffect(() => {
    if (!resetId || !anyUid || !firebaseReady) return;
    return watchPasswordReset(resetId, setReset);
  }, [resetId, anyUid]);

  function clearRequest() {
    localStorage.removeItem(KEY);
    setResetId(null);
    setReset(undefined);
  }

  async function sendRequest(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const p = normalizePhone(phone);
    if (!p) return setErr(bn ? "সঠিক ১১ সংখ্যার মোবাইল নাম্বার দিন" : "Enter a correct 11-digit mobile number");
    setBusy(true);
    try {
      const me = await ensureUid();
      const id = await createPasswordReset(me.uid, p, name);
      await resetApi(me.token, { action: "created", id });
      localStorage.setItem(KEY, id);
      setResetId(id);
    } catch (e) {
      console.error(e);
      setErr(bn ? "সমস্যা হয়েছে। আবার চেষ্টা করুন।" : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function setNewPassword(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (pw1.length < 6) return setErr(bn ? "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন" : "Password must be at least 6 characters");
    if (pw1 !== pw2) return setErr(bn ? "দুই জায়গায় একই পাসওয়ার্ড দিন" : "The two passwords do not match");
    setBusy(true);
    try {
      const me = await ensureUid();
      const r = await resetApi(me.token, { action: "complete", id: resetId!, password: pw1 });
      if (!r.ok) {
        setErr(
          r.error === "expired"
            ? bn ? "সময় শেষ হয়ে গেছে (২৪ ঘণ্টা)। আবার অনুরোধ করুন।" : "Time is over (24 hours). Please request again."
            : bn ? "সমস্যা হয়েছে। আবার চেষ্টা করুন।" : "Something went wrong. Try again.",
        );
        return;
      }
      localStorage.removeItem(KEY);
      setFinished(true);
    } finally {
      setBusy(false);
    }
  }

  const support = SITE.team.appSupport;
  const emergencyNote = (
    <Link href="/requests/new" className="flex items-center gap-3 rounded-2xl border border-blood/25 bg-blood-soft/60 p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blood text-white">
        <IconDrop size={20} />
      </span>
      <span className="text-[13.5px] leading-snug">
        <b>{bn ? "জরুরি রক্ত লাগলে অপেক্ষা করবেন না।" : "Need blood urgently? Don't wait."}</b>{" "}
        {bn ? "পাসওয়ার্ড ছাড়াই \"রক্ত চাই\" থেকে পোস্ট করুন বা রক্তদাতাকে সরাসরি ফোন করুন →" : "Post from \"Need blood\" without a password, or call a donor directly →"}
      </span>
    </Link>
  );

  let content;
  if (!ready || (resetId && reset === undefined)) {
    content = <Spinner />;
  } else if (finished) {
    content = (
      <div className="grid grid-cols-1 gap-3 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ok-soft text-3xl">✓</div>
        <h2 className="text-xl font-bold">{bn ? "নতুন পাসওয়ার্ড সেট হয়েছে" : "New password is set"}</h2>
        <p className="text-sm text-muted">{bn ? "এখন মোবাইল নাম্বার আর নতুন পাসওয়ার্ড দিয়ে ঢুকুন।" : "Now log in with your mobile number and the new password."}</p>
        <Link href="/profile?login=1" className="btn btn-primary py-3">
          {bn ? "লগইন করুন" : "Log in"}
        </Link>
      </div>
    );
  } else if (!resetId || !reset || reset.status === "done") {
    // Step 1: ask
    content = (
      <form onSubmit={sendRequest} className="grid grid-cols-1 gap-4">
        <p className="text-[14px] text-muted">
          {bn
            ? "আপনার মোবাইল নাম্বার দিন। অ্যাডমিন আপনাকে ফোন করে নিশ্চিত হয়ে অনুমোদন দিলে এই ফোন থেকেই নতুন পাসওয়ার্ড দিতে পারবেন।"
            : "Enter your mobile number. After an admin calls you and approves, you can set a new password from this phone."}
        </p>
        <Field label={bn ? "মোবাইল নাম্বার (যেটা দিয়ে অ্যাকাউন্ট খুলেছিলেন)" : "Mobile number (used for your account)"}>
          <input className="input tabular-nums" inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label={bn ? "আপনার নাম (ইচ্ছা হলে)" : "Your name (optional)"}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        {err && <Notice tone="error">{err}</Notice>}
        <button className="btn btn-primary py-3.5 text-[16px]" disabled={busy}>
          <Busy on={busy}>{bn ? "অ্যাডমিনের কাছে অনুরোধ পাঠান" : "Send request to admin"}</Busy>
        </button>
      </form>
    );
  } else if (reset.status === "pending") {
    // Step 2: waiting
    content = (
      <div className="grid grid-cols-1 gap-4">
        <div className="flex items-center gap-3 rounded-2xl bg-wait-soft p-4">
          <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-wait/30 border-t-wait" />
          <div>
            <div className="font-bold text-wait">{bn ? "অ্যাডমিনের অনুমোদনের অপেক্ষায়" : "Waiting for admin approval"}</div>
            <div className="text-[13px] text-wait/90">
              {bn ? `নাম্বার: ${fmtPhone(reset.phone)} · অ্যাডমিন আপনাকে ফোন করতে পারেন` : `Number: ${fmtPhone(reset.phone)} · an admin may call you`}
            </div>
          </div>
        </div>
        <p className="text-[13.5px] text-muted">
          {bn
            ? "অনুমোদন হলে এই পাতা নিজেই বদলে যাবে। পাতা বন্ধ করলেও সমস্যা নেই। পরে এই ফোন থেকে আবার \"পাসওয়ার্ড ভুলে গেছেন?\" চাপলেই হবে।"
            : "This page changes by itself when approved. You can close it. Later tap \"Forgot password?\" again on this phone."}
        </p>
        <PushOptIn />
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
          <div className="min-w-0 flex-1 text-[13.5px]">
            {bn ? "তাড়াতাড়ি দরকার? সাপোর্টে জানান:" : "In a hurry? Tell support:"} <b>{support.name}</b>
          </div>
          <WhatsAppLink phone={support.phone} size="sm" />
        </div>
        <button onClick={clearRequest} className="text-sm text-muted underline underline-offset-4">
          {bn ? "অনুরোধ বাতিল করুন" : "Cancel request"}
        </button>
      </div>
    );
  } else if (reset.status === "approved") {
    // Step 3: set the new password
    content = (
      <form onSubmit={setNewPassword} className="grid grid-cols-1 gap-4">
        <Notice tone="ok">✅ {bn ? "অ্যাডমিন অনুমোদন দিয়েছেন। এখন নতুন পাসওয়ার্ড দিন।" : "Approved by an admin. Now set a new password."}</Notice>
        <Field label={bn ? "নতুন পাসওয়ার্ড" : "New password"}>
          <PasswordInput value={pw1} onChange={setPw1} autoComplete="new-password" />
        </Field>
        <Field label={bn ? "আবার একই পাসওয়ার্ড" : "Same password again"}>
          <PasswordInput value={pw2} onChange={setPw2} autoComplete="new-password" />
        </Field>
        {err && <Notice tone="error">{err}</Notice>}
        <button className="btn btn-primary py-3.5 text-[16px]" disabled={busy}>
          <Busy on={busy}>{bn ? "নতুন পাসওয়ার্ড সেট করুন" : "Set new password"}</Busy>
        </button>
      </form>
    );
  } else {
    // rejected
    content = (
      <div className="grid grid-cols-1 gap-3">
        <Notice tone="error">{bn ? "অ্যাডমিন অনুরোধটি বাতিল করেছেন।" : "An admin rejected the request."}</Notice>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
          <div className="min-w-0 flex-1 text-[13.5px]">
            {bn ? "সাহায্যের জন্য যোগাযোগ:" : "For help contact:"} <b>{support.name}</b>
          </div>
          <WhatsAppLink phone={support.phone} size="sm" />
        </div>
        <button onClick={clearRequest} className="btn btn-outline">
          {bn ? "আবার অনুরোধ করুন" : "Request again"}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-md grid-cols-1 gap-4">
      <div className="card p-5 sm:p-7">
        <div className="mb-5 flex flex-col items-center text-center">
          <Logo size={52} />
          <h1 className="mt-3 text-xl font-bold">{bn ? "পাসওয়ার্ড ভুলে গেছেন?" : "Forgot password?"}</h1>
        </div>
        {content}
      </div>
      {!finished && emergencyNote}
    </div>
  );
}

/** "Get an alert when approved" — works for the hidden account too */
function PushOptIn() {
  const { lang } = useI18n();
  const { anyUid } = useAuth();
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    getPushState().then(setState);
  }, []);
  if (!anyUid || state === null || state === "unsupported" || state === "blocked" || state === "ios-not-installed") return null;
  if (state === "on")
    return <p className="text-[13px] font-semibold text-ok">🔔 {lang === "bn" ? "অনুমোদন হলে ফোনে খবর পাবেন" : "You will get an alert when approved"}</p>;
  return (
    <button onClick={async () => setState(await enablePush(anyUid))} className="btn btn-soft">
      <IconBell size={18} /> {lang === "bn" ? "অনুমোদন হলে ফোনে খবর পেতে চাপুন" : "Get an alert when approved"}
    </button>
  );
}
