"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  deleteRequest,
  isExpired,
  listMyRequests,
  reopenRequest,
  resendNotify,
  RESEND_GAP_MS,
  RESEND_MAX,
  setBagsFilled,
  type BloodRequest,
} from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { num, useI18n } from "@/lib/i18n";
import { RequestCard } from "@/components/RequestCard";
import { Empty, Spinner } from "@/components/ui";
import { IconBell, IconCheck, IconPlus, IconTrash } from "@/components/Icons";

export default function MyRequestsPage() {
  const { t, lang } = useI18n();
  const bn = lang === "bn";
  const { ready, anyUid, ensureUid } = useAuth();
  const [sending, setSending] = useState("");
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  // Re-render every minute so the "send again" countdown stays right
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const [list, setList] = useState<BloodRequest[] | null>(null);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!anyUid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nobody has posted from this phone yet
      setList([]);
      return;
    }
    listMyRequests(anyUid)
      .then(setList)
      .catch(() => setList([]));
  }, [ready, anyUid]);

  if (!ready) return <Spinner />;

  const open = list?.filter((r) => r.status === "open" && !isExpired(r)).length ?? 0;
  const done = list?.filter((r) => r.status === "done").length ?? 0;

  async function filled(r: BloodRequest, n: number) {
    setBusyId(r.id);
    try {
      const nr = await setBagsFilled(r, n);
      setList((l) => l!.map((x) => (x.id === r.id ? nr : x)));
    } finally {
      setBusyId("");
    }
  }

  const timeText = (ms: number) => {
    const m = Math.max(1, Math.ceil(Math.min(ms, RESEND_GAP_MS) / 60000));
    const h = Math.floor(m / 60), mm = m % 60;
    if (bn) return [h ? `${num(h, "bn")} ঘণ্টা` : "", mm ? `${num(mm, "bn")} মিনিট` : ""].filter(Boolean).join(" ");
    return [h ? `${h} h` : "", mm ? `${mm} min` : ""].filter(Boolean).join(" ");
  };

  /** 2:59 style, for the small label on the bell */
  const shortTime = (ms: number) => {
    const m = Math.max(1, Math.ceil(Math.min(ms, RESEND_GAP_MS) / 60000));
    const v = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
    return num(v, bn ? "bn" : "en");
  };

  async function resend(r: BloodRequest) {
    setSending(r.id);
    try {
      const me = await ensureUid();
      const res = await resendNotify(me.token, r.id);
      setNow(Date.now());
      let text: string, ok = false;
      if ("count" in res) {
        ok = true;
        text = bn ? `🔔 আবার খবর গেছে ${num(res.count, "bn")} জনের কাছে` : `🔔 Alert sent again to ${res.count}`;
        setList((l) => l!.map((x) => (x.id === r.id ? { ...x, notifiedAtMs: Date.now(), resendCount: (x.resendCount ?? 0) + 1 } : x)));
      } else if (res.error === "wait") {
        text = bn ? `${timeText(res.nextAtMs - Date.now())} পর আবার পাঠাতে পারবেন` : `You can send again in ${timeText(res.nextAtMs - Date.now())}`;
        setList((l) => l!.map((x) => (x.id === r.id ? { ...x, notifiedAtMs: res.nextAtMs - RESEND_GAP_MS } : x)));
      } else if (res.error === "max") {
        text = bn ? "এই অনুরোধে আর খবর পাঠানো যাবে না। জরুরি রক্তের দলকে সরাসরি ফোন করুন।" : "No more alerts for this request. Please call the emergency blood team.";
        setList((l) => l!.map((x) => (x.id === r.id ? { ...x, resendCount: RESEND_MAX } : x)));
      } else {
        text = t("somethingWrong");
      }
      setMsg((m) => ({ ...m, [r.id]: { ok, text } }));
    } finally {
      setSending("");
    }
  }

  async function remove(r: BloodRequest) {
    if (!confirm(t("confirmDelete"))) return;
    await deleteRequest(r.id);
    setList((l) => l!.filter((x) => x.id !== r.id));
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{bn ? "আমার অনুরোধ" : "My requests"}</h1>
        <Link href="/requests/new" className="btn btn-primary py-2 text-sm">
          <IconPlus size={18} /> {t("newRequest")}
        </Link>
      </div>

      <section className="grid grid-cols-3 gap-2.5">
        {[
          { label: bn ? "চলমান" : "Open", value: open, cls: "text-wait" },
          { label: bn ? "পূরণ হয়েছে" : "Fulfilled", value: done, cls: "text-ok" },
          { label: bn ? "মোট" : "Total", value: list?.length ?? 0, cls: "text-blood" },
        ].map((s) => (
          <div key={s.label} className="card py-4 text-center">
            <div className={`text-2xl font-bold tabular-nums ${s.cls}`}>{list ? num(s.value, lang) : "…"}</div>
            <div className="text-[13px] text-muted">{s.label}</div>
          </div>
        ))}
      </section>

      {list === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty>{bn ? "আপনি এখনো রক্তের অনুরোধ দেননি" : "You have not posted any request yet"}</Empty>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => {
            const got = r.bagsFilled ?? 0;
            return (
              <RequestCard
                key={r.id}
                r={r}
                compact
                actions={
                  <>
                    {r.status === "open" && !isExpired(r) ? (
                      <>
                        <p className="w-full text-[13px] text-muted">
                          {bn ? `পাওয়া গেছে: ${num(got, "bn")} / ${num(r.bags, "bn")} ব্যাগ` : `Found: ${got} / ${r.bags} bag(s)`}
                        </p>
                        <button onClick={() => filled(r, got + 1)} disabled={busyId === r.id} className="btn btn-ok flex-1 py-2 text-sm">
                          <IconCheck size={16} /> {bn ? "১ ব্যাগ পাওয়া গেছে" : "1 bag found"}
                        </button>
                        <button onClick={() => filled(r, r.bags)} disabled={busyId === r.id} className="btn btn-outline py-2 text-sm text-ok">
                          {bn ? "সব পাওয়া গেছে" : "All found"}
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={async () => {
                          setBusyId(r.id);
                          try {
                            const nr = await reopenRequest(r);
                            setList((l) => l!.map((x) => (x.id === r.id ? nr : x)));
                          } finally {
                            setBusyId("");
                          }
                        }}
                        disabled={busyId === r.id}
                        className="btn btn-outline flex-1 py-2 text-sm"
                      >
                        ↺ {bn ? "এখনো লাগবে? আজকের তারিখে আবার চালু করুন" : "Still needed? Reopen for today"}
                      </button>
                    )}
                    <div className="flex w-full justify-end gap-2">
                    {r.status === "open" && !isExpired(r) && (() => {
                      const left = RESEND_MAX - (r.resendCount ?? 0);
                      const wait = r.notifiedAtMs ? r.notifiedAtMs + RESEND_GAP_MS - now : 0;
                      const can = left > 0 && wait <= 0;
                      const label = bn ? "রক্ত পাননি? আবার খবর পাঠান" : "Not found? Alert donors again";
                      return (
                        <button
                          onClick={() => can && resend(r)}
                          disabled={!can || sending === r.id}
                          title={left <= 0 ? (bn ? "আর পাঠানো যাবে না" : "No more alerts") : wait > 0 ? (bn ? `${timeText(wait)} পর আবার পাঠানো যাবে` : `Again in ${timeText(wait)}`) : label}
                          aria-label={label}
                          className={`btn relative h-10 gap-1 px-3 py-2 text-sm ${can ? "btn-primary" : "btn-outline text-muted"}`}
                        >
                          {sending === r.id ? (
                            <span className="block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                          ) : (
                            <IconBell size={17} className={can ? "animate-[ring_1.2s_ease-in-out_2]" : ""} />
                          )}
                          {!can && left > 0 && <span className="text-[12px] tabular-nums">{shortTime(wait)}</span>}
                        </button>
                      );
                    })()}
                    <button onClick={() => remove(r)} className="btn btn-outline h-10 px-3 py-2 text-sm text-blood" aria-label={t("delete")}>
                      <IconTrash size={16} />
                    </button>
                    </div>
                    {msg[r.id] && (
                      <p className={`w-full text-center text-[13px] font-semibold ${msg[r.id].ok ? "text-ok" : "text-wait"}`}>{msg[r.id].text}</p>
                    )}
                  </>
                }
              />
            );
          })}
        </section>
      )}
    </div>
  );
}
