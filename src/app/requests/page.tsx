"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BLOOD_GROUPS } from "@/config/site";
import { deleteRequest, isExpired, listRequests, setRequestStatus, todayISO, type BloodRequest } from "@/lib/data";
import { firebaseReady } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { num, useI18n } from "@/lib/i18n";
import { RequestCard } from "@/components/RequestCard";
import { MapView, type MapPoint } from "@/components/Map";
import { Empty, Spinner } from "@/components/ui";
import { IconCheck, IconPlus, IconTrash } from "@/components/Icons";

export default function RequestsPage() {
  const { t, lang } = useI18n();
  const { anyUid, isAdmin } = useAuth();
  const [list, setList] = useState<BloodRequest[] | null>(null);
  const [group, setGroup] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const load = () => {
    if (!firebaseReady) return;
    listRequests(40)
      .then((r) => {
        setList(r);
        if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: "smooth" }), 100);
      })
      .catch(() => setList([]));
  };

  useEffect(() => {
    load();
  }, []);

  // Live board: open and the "needed on" day has not passed. Past ones go to the bottom list.
  const today = todayISO();
  const open = useMemo(
    () => list?.filter((r) => r.status === "open" && !isExpired(r, today) && (!group || r.bloodGroup === group)) ?? [],
    [list, group, today],
  );
  const done = list?.filter((r) => r.status === "done" || isExpired(r, today)) ?? [];

  const points = useMemo<MapPoint[]>(
    () =>
      open
        .filter((r) => r.location)
        .map((r) => ({ ...r.location!, id: r.id, label: r.bloodGroup, title: `${r.bloodGroup} · ${r.hospital}`, href: `#${r.id}` })),
    [open],
  );

  async function markDone(r: BloodRequest) {
    await setRequestStatus(r.id, "done");
    setList((l) => l?.map((x) => (x.id === r.id ? { ...x, status: "done" } : x)) ?? null);
  }
  async function remove(r: BloodRequest) {
    if (!confirm(t("confirmDelete"))) return;
    await deleteRequest(r.id);
    setList((l) => l?.filter((x) => x.id !== r.id) ?? null);
  }

  const actionsFor = (r: BloodRequest) => {
    const mine = Boolean(anyUid && (r.createdBy === anyUid || isAdmin));
    if (!mine) return undefined;
    return (
      <>
        {r.status === "open" && (
          <button onClick={() => markDone(r)} className="btn btn-ok flex-1 py-2 text-sm">
            <IconCheck size={16} /> {lang === "bn" ? "রক্ত পাওয়া গেছে, বন্ধ করুন" : "Blood found, close"}
          </button>
        )}
        <button onClick={() => remove(r)} className="btn btn-outline py-1.5 text-sm text-blood">
          <IconTrash size={16} /> {t("delete")}
        </button>
      </>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      {/* Header */}
      <section className="relative overflow-hidden rounded-[1.5rem] border border-blood/10 bg-gradient-to-br from-white via-white to-blood-soft p-6 md:p-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-sm font-semibold text-blood">
              <span className="pulse-dot relative h-2 w-2 rounded-full bg-blood text-blood" />
              {lang === "bn" ? "লাইভ অনুরোধ বোর্ড" : "Live request board"}
            </p>
            <h1 className="mt-2 text-[32px] font-bold leading-[1.15] md:text-[46px]">
              {lang === "bn" ? "রক্তের অনুরোধে" : "Respond to"}
              <br />
              <span className="text-blood">{lang === "bn" ? "সাড়া দিন" : "blood requests"}</span>
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              {lang === "bn"
                ? "আশেপাশের মানুষের জরুরি রক্তের দরকার দেখুন। আপনার গ্রুপ মিললে একটা ফোন করুন। একটি পরিবারকে বাঁচাতে পারেন।"
                : "See who nearby urgently needs blood. If your group matches, make a call. You can save a family."}
            </p>
            <Link href="/requests/new" className="btn btn-primary mt-5 px-6 py-3 text-[15px]">
              <IconPlus size={18} /> {lang === "bn" ? "নতুন অনুরোধ দিন" : "Post a new request"}
            </Link>
          </div>
          <div className="hidden h-36 w-44 shrink-0 flex-col items-center justify-center gap-2 rounded-3xl bg-gradient-to-br from-[#d4161f] to-blood-dark text-white shadow-[0_18px_40px_-18px_rgba(134,10,21,0.9)] md:flex">
            <span className="text-4xl font-bold tabular-nums">{list ? num(open.length, lang) : "…"}</span>
            <span className="text-sm font-semibold">{lang === "bn" ? "চলমান অনুরোধ" : "open requests"}</span>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="card flex flex-wrap items-center gap-2 p-3">
        <button onClick={() => setGroup("")} className={`chip ${group === "" ? "chip-on" : ""}`}>
          {lang === "bn" ? "সব গ্রুপ" : "All groups"}
        </button>
        {BLOOD_GROUPS.map((g) => (
          <button key={g} onClick={() => setGroup(g)} className={`chip min-w-11 justify-center font-bold ${group === g ? "chip-on" : ""}`}>
            {g}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button onClick={() => setShowMap((s) => !s)} className={`chip ${showMap ? "chip-on" : ""}`}>
            🗺️ {lang === "bn" ? "ম্যাপ" : "Map"}
          </button>
          <button onClick={load} className="chip">
            ↻ {lang === "bn" ? "রিফ্রেশ" : "Refresh"}
          </button>
        </div>
      </section>

      {list && (
        <div className="flex items-center justify-between px-1 text-sm">
          <p className="font-semibold">
            {num(open.length, lang)} {lang === "bn" ? "টি অনুরোধ চলছে" : "open requests"}
          </p>
          <p className="hidden text-muted sm:block">{lang === "bn" ? "আপনার একটি ফোনেই রোগী দ্রুত রক্ত পায়" : "Your call helps patients get blood faster"}</p>
        </div>
      )}

      {showMap && (
        <div className="grid grid-cols-1 gap-1.5">
          <MapView points={points} />
          <p className="px-1 text-xs text-muted">
            {lang === "bn" ? "শুধু যারা ম্যাপে জায়গা দিয়েছেন তাদের দেখানো হচ্ছে।" : "Only requests with a map location are shown."}
          </p>
        </div>
      )}

      {!firebaseReady ? null : list === null ? (
        <Spinner label={t("loading")} />
      ) : (
        <>
          {open.length === 0 ? (
            <Empty>{t("noRequests")}</Empty>
          ) : (
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {open.map((r) => (
                <RequestCard key={r.id} r={r} actions={actionsFor(r)} />
              ))}
            </section>
          )}
          {done.length > 0 && (
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <button onClick={() => setShowDone((s) => !s)} className="btn btn-outline text-sm text-muted md:col-span-2 lg:col-span-3">
                {t("showDone")} ({num(done.length, lang)}) {showDone ? "▲" : "▼"}
              </button>
              {showDone && done.map((r) => <RequestCard key={r.id} r={r} actions={actionsFor(r)} compact />)}
            </section>
          )}
        </>
      )}
    </div>
  );
}
