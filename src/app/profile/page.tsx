"use client";

import { DatePicker } from "@/components/DatePicker";
import Link from "next/link";
import { useEffect, useState } from "react";
import { emailToPhone, useAuth } from "@/lib/auth";
import { recordDonation, saveOwnDonor, setPaused, todayISO, type DonorInput } from "@/lib/data";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";
import { useI18n } from "@/lib/i18n";
import { DonorCard } from "@/components/DonorCard";
import { DonorForm } from "@/components/DonorForm";
import { JoinPanel } from "@/components/LoginPanel";
import { AppSupport } from "@/components/ContactRow";
import { Notice, Sheet, Spinner } from "@/components/ui";
import { IconBell, IconCalendar, IconEdit, IconLogout } from "@/components/Icons";

export default function ProfilePage() {
  const { t, lang } = useI18n();
  const { ready, user, donor, refreshDonor, logout } = useAuth();
  const [joining, setJoining] = useState(false);
  const [editing, setEditing] = useState(false);
  const [otherDate, setOtherDate] = useState(false);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (!ready) return <Spinner />;
  if (!user || joining) return <JoinPanel onBusy={setJoining} />;

  const phoneFromLogin = emailToPhone(user.email);

  async function save(input: DonorInput) {
    await saveOwnDonor(user!.uid, input, donor);
    await refreshDonor();
    setEditing(false);
    setMsg(t("saved"));
  }

  async function donated(d: string) {
    if (!donor) return;
    setBusy(true);
    try {
      await recordDonation(donor, d);
      await refreshDonor();
      setOtherDate(false);
      setMsg(t("donatedThanks"));
    } finally {
      setBusy(false);
    }
  }

  async function togglePause() {
    if (!donor) return;
    setBusy(true);
    try {
      await setPaused(donor, !donor.paused);
      await refreshDonor();
    } finally {
      setBusy(false);
    }
  }

  // Logged in but no donor details yet (Google login or number-only account)
  if (!donor) {
    return (
      <div className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t("createProfile")}</h1>
          <p className="text-sm text-muted">
            {t("welcome")}
            {user.displayName ? `, ${user.displayName}` : ""} 👋 {t("registerSub")}
          </p>
        </div>
        <div className="card p-4 sm:p-6">
          <DonorForm
            initial={null}
            defaultPhone={phoneFromLogin ?? ""}
            lockPhone={Boolean(phoneFromLogin)}
            submitLabel={t("registerBtn")}
            onSubmit={save}
          />
        </div>
        <Link href="/my-requests" className="card flex items-center gap-3 p-4 transition hover:border-blood/40">
          <span className="text-2xl">📋</span>
          <span className="flex-1 font-semibold">{lang === "bn" ? "আমার রক্তের অনুরোধ" : "My blood requests"}</span>
          <span className="text-xl text-blood">→</span>
        </Link>
        <button onClick={logout} className="btn btn-outline text-blood">
          <IconLogout size={18} /> {t("logout")}
        </button>
        <AppSupport />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <h1 className="text-2xl font-bold">{t("myProfile")}</h1>
      {msg && <Notice tone="ok">{msg}</Notice>}
      {msg === t("donatedThanks") && (
        <Link href="/card" className="btn btn-primary py-3.5 text-[16px]">
          🎉 {lang === "bn" ? "ধন্যবাদ কার্ড বানিয়ে শেয়ার করুন" : "Make & share your thank-you card"}
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="grid grid-cols-1 gap-4">
          <DonorCard donor={donor} />
          {(donor.helps?.length ?? 0) > 0 && (
            <div className="card flex flex-wrap gap-2 p-3 text-sm">
              {donor.helps?.includes("oxygen") && <span className="chip">🫁 {t("oxygen")}</span>}
              {donor.helps?.includes("grave") && <span className="chip">🤲 {t("grave")}</span>}
              <span className="self-center text-muted">{lang === "bn" ? "এই কাজে আগ্রহী (দরকারে অ্যাডমিন যোগাযোগ করবেন)" : "Interested (admins will contact you when needed)"}</span>
            </div>
          )}
          <section className="card grid grid-cols-1 gap-2.5 p-4">
            <button onClick={() => confirm(t("donatedToday") + "?") && donated(todayISO())} disabled={busy} className="btn btn-primary py-3.5 text-[16px]">
              {t("donatedToday")}
            </button>
            <button
              onClick={() => {
                setDate(todayISO());
                setOtherDate(true);
              }}
              className="btn btn-outline"
            >
              <IconCalendar size={18} /> {t("donatedOn")}
            </button>
            <button onClick={togglePause} disabled={busy} className="btn btn-soft text-sm">
              {donor.paused ? t("unpause") : t("pause")}
            </button>
          </section>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <PushCard uid={user.uid} />
          {donor.lastDonation && (
            <Link href="/card" className="card flex items-center gap-3 border-blood/30 bg-blood-soft/50 p-4 transition hover:border-blood/50">
              <span className="text-2xl">🎉</span>
              <span className="flex-1">
                <span className="block font-semibold">{lang === "bn" ? "আমার ধন্যবাদ কার্ড" : "My thank-you card"}</span>
                <span className="block text-[13px] text-muted">{lang === "bn" ? "ছবি দিয়ে বানিয়ে শেয়ার করুন" : "Add a photo and share"}</span>
              </span>
              <span className="text-xl text-blood">→</span>
            </Link>
          )}
          <Link href="/my-requests" className="card flex items-center gap-3 p-4 transition hover:border-blood/40">
            <span className="text-2xl">📋</span>
            <span className="flex-1 font-semibold">{lang === "bn" ? "আমার রক্তের অনুরোধ" : "My blood requests"}</span>
            <span className="text-xl text-blood">→</span>
          </Link>
          <div className="grid grid-cols-2 gap-2.5">
            <button onClick={() => setEditing(true)} className="btn btn-outline">
              <IconEdit size={18} /> {t("edit")}
            </button>
            <button onClick={logout} className="btn btn-outline text-blood">
              <IconLogout size={18} /> {t("logout")}
            </button>
          </div>
        </div>
      </div>

      <AppSupport />

      <Sheet open={editing} onClose={() => setEditing(false)} title={t("edit")}>
        <DonorForm initial={donor} lockPhone={Boolean(phoneFromLogin)} submitLabel={t("save")} onSubmit={save} />
      </Sheet>

      <Sheet open={otherDate} onClose={() => setOtherDate(false)} title={t("donatedOn")}>
        <div className="grid grid-cols-1 gap-3">
          <div>
            <span className="label">{t("lastDonated")}</span>
            <DatePicker value={date} onChange={setDate} max={todayISO()} quick={["today", "yesterday"]} />
          </div>
          <button onClick={() => date && donated(date)} disabled={busy || !date} className="btn btn-primary py-3">
            {t("save")}
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function PushCard({ uid }: { uid: string }) {
  const { t, lang } = useI18n();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushState().then(setState);
  }, []);

  if (state === null) return null;

  async function enable() {
    setBusy(true);
    try {
      setState(await enablePush(uid));
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card flex gap-3 p-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${state === "on" ? "bg-ok-soft text-ok" : "bg-blood-soft text-blood"}`}>
        <IconBell size={22} />
      </span>
      <div className="grid flex-1 grid-cols-1 gap-2">
        <div>
          <div className="font-bold">{t("notifTitle")}</div>
          <div className="text-sm text-muted">{t("notifSub")}</div>
        </div>
        {state === "on" ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-ok">{t("notifEnabled")}</span>
            <button
              onClick={async () => {
                if (!confirm(lang === "bn" ? "ফোনে খবর পাওয়া বন্ধ করবেন?" : "Turn off alerts on this phone?")) return;
                setState(await disablePush());
              }}
              className="btn btn-outline py-1.5 text-sm text-muted"
            >
              {lang === "bn" ? "বন্ধ করুন" : "Turn off"}
            </button>
          </div>
        ) : state === "off" ? (
          <button onClick={enable} disabled={busy} className="btn btn-primary py-2 text-sm">
            {t("notifOn")}
          </button>
        ) : state === "blocked" ? (
          <Notice>{t("notifBlocked")}</Notice>
        ) : state === "ios-not-installed" ? (
          <Notice>{t("notifIos")}</Notice>
        ) : (
          <Notice>{t("notifUnsupported")}</Notice>
        )}
      </div>
    </section>
  );
}
