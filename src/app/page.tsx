"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BLOOD_GROUPS, SITE } from "@/config/site";
import { donorStats, getSettings, isExpired, listRequests, topDonors, type BloodRequest, type Donor } from "@/lib/data";
import { firebaseReady } from "@/lib/firebase";
import { useGeo } from "@/lib/geo";
import { num, useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { InstallPrompt } from "@/components/InstallPrompt";
import { RequestCard } from "@/components/RequestCard";
import { IconDrop, IconSearch, IconShare } from "@/components/Icons";
import { Empty, Spinner } from "@/components/ui";
import { AppSupport } from "@/components/ContactRow";

export default function Home() {
  const { t, lang } = useI18n();
  const { donor, ready } = useAuth();
  const geo = useGeo();
  const [stats, setStats] = useState<{ total: number; available: number } | null>(null);
  const [reqs, setReqs] = useState<BloodRequest[] | null>(null);
  const [top, setTop] = useState<Donor[]>([]);

  useEffect(() => {
    if (!firebaseReady) return;
    donorStats().then(setStats).catch(() => setStats({ total: 0, available: 0 }));
    // "Top donors" appears only after an admin turns it on (Admin > Oxygen/Settings tab)
    getSettings()
      .then((st) => (st.showTopDonors ? topDonors(5) : []))
      .then(setTop)
      .catch(() => setTop([]));
    listRequests(10)
      .then((r) => setReqs(r.filter((x) => x.status === "open" && !isExpired(x))))
      .catch(() => setReqs([]));
  }, []);

  async function shareApp() {
    const text = `${lang === "bn" ? SITE.nameBn : SITE.nameEn}: ${lang === "bn" ? SITE.taglineBn : SITE.taglineEn}`;
    const url = location.origin;
    if (navigator.share) navigator.share({ title: SITE.nameEn, text, url }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(text + "\n" + url)}`, "_blank");
  }

  const statItems = [
    { label: t("totalDonors"), value: stats?.total },
    { label: t("availableNow"), value: stats?.available, ok: true },
    { label: t("openRequests"), value: reqs?.length },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 md:gap-8">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr]">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-[#d4161f] via-blood to-blood-dark p-5 text-white shadow-[0_18px_40px_-18px_rgba(134,10,21,0.8)] md:p-9">
          <svg className="pointer-events-none absolute -right-10 -top-6 h-56 w-56 opacity-[0.12] md:h-80 md:w-80" viewBox="0 0 24 24" fill="white" aria-hidden>
            <path d="M12 2.7S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.7 12 2.7z" />
          </svg>
          <p className="text-sm font-medium text-white/80">
            {lang === "bn" ? "খরিয়াটি · আশাশুনি · সাতক্ষীরা" : "Khariati · Assasuni · Satkhira"}
          </p>
          <h1 className="mt-1 text-[26px] font-bold leading-tight md:text-[40px]">{t("heroTitle")}</h1>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-white/85 md:text-base">{t("heroSub")}</p>
          <div className="mt-5 grid max-w-md grid-cols-2 gap-2.5">
            <Link href="/donors" className="btn bg-white py-3 text-blood-dark shadow-md hover:bg-white/90">
              <IconSearch size={19} /> {t("findDonor")}
            </Link>
            <Link href="/requests/new" className="btn border border-white/50 bg-white/10 py-3 text-white backdrop-blur hover:bg-white/20">
              <IconDrop size={19} /> {t("needBlood")}
            </Link>
          </div>
        </section>

        <div className="grid grid-cols-1 content-start gap-3">
          {/* Stats */}
          <section className="grid grid-cols-3 gap-2.5">
            {statItems.map((s) => (
              <div key={s.label} className="card px-2 py-3 text-center md:py-5">
                <div className={`text-2xl font-bold tabular-nums md:text-3xl ${s.ok ? "text-ok" : "text-blood"}`}>
                  {s.value === undefined ? (
                  <span className="inline-block h-6 w-6 animate-spin rounded-full border-[3px] border-current border-r-transparent opacity-60" aria-label="loading" />
                ) : (
                  num(s.value, lang)
                )}
                </div>
                <div className="mt-0.5 text-[12px] leading-tight text-muted md:text-[13px]">{s.label}</div>
              </div>
            ))}
          </section>

          <InstallPrompt />

          {/* Become donor */}
          {ready && !donor && (
            <Link href="/profile" className="card flex items-center gap-3 border-dashed border-blood/40 p-4 transition hover:border-blood">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blood text-white">
                <IconDrop size={24} />
              </span>
              <div className="flex-1">
                <div className="font-bold">{t("becomeDonor")}</div>
                <div className="text-sm text-muted">{t("becomeDonorSub")}</div>
              </div>
              <span className="text-xl text-blood">→</span>
            </Link>
          )}

          {/* Other services */}
          <section className="grid grid-cols-2 gap-2.5">
            {(
              [
                ["🫁", t("oxygenTitle"), "/services/new?type=oxygen"],
                ["🤲", t("graveTitle"), "/services/new?type=grave"],
              ] as const
            ).map(([e, label, href]) => (
              <Link key={href} href={href} className="card flex items-center gap-2.5 p-3 transition hover:border-blood/40">
                <span className="text-2xl">{e}</span>
                <span className="text-[14px] font-semibold leading-snug">{label}</span>
              </Link>
            ))}
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        <div className="grid grid-cols-1 content-start gap-6">
          {/* Blood groups */}
          <section>
            <h2 className="section-title mb-2.5">{t("pickGroup")}</h2>
            <div className="grid grid-cols-4 gap-2.5">
              {BLOOD_GROUPS.map((g) => (
                <Link
                  key={g}
                  href={`/donors?g=${encodeURIComponent(g)}`}
                  className="card group flex aspect-square flex-col items-center justify-center gap-1 transition hover:border-blood/40 active:scale-95 lg:aspect-[4/3]"
                >
                  <IconDrop size={18} className="text-blood/70" />
                  <span className="text-xl font-bold text-ink group-hover:text-blood">{g}</span>
                </Link>
              ))}
            </div>
          </section>

          {/* Our area */}
          <section>
            <h2 className="section-title mb-2.5">{t("ourArea")}</h2>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
              {SITE.priorityUpazilas.map((id) => {
                const u = geo?.upazila(id);
                if (!u && geo) return null;
                return (
                  <Link key={id} href={`/donors?u=${id}`} className={`chip hover:border-blood/40 ${id === SITE.home.upazila ? "chip-on" : ""}`}>
                    {u ? u[lang] : "…"}
                  </Link>
                );
              })}
            </div>
          </section>

        </div>

        {/* Latest requests */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="section-title">{t("latestRequests")}</h2>
            <Link href="/requests" className="text-sm font-semibold text-blood">
              {t("seeAll")} →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-2.5">
            {reqs === null && firebaseReady ? (
              <Spinner label={t("loading")} />
            ) : !reqs || reqs.length === 0 ? (
              <Empty>{t("noRequests")}</Empty>
            ) : (
              reqs.slice(0, 3).map((r) => <RequestCard key={r.id} r={r} compact />)
            )}
          </div>

          {top.length > 0 && (
            <div className="mt-6">
              <h2 className="section-title mb-2.5">🏆 {lang === "bn" ? "সেরা রক্তদাতা" : "Top donors"}</h2>
              <ol className="card divide-y divide-line">
                {top.map((d, i) => (
                  <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                        i === 0 ? "bg-[#f5c518] text-ink" : i === 1 ? "bg-[#d5d8dc] text-ink" : i === 2 ? "bg-[#d89a5b] text-white" : "bg-paper text-muted"
                      }`}
                    >
                      {num(i + 1, lang)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{d.name}</div>
                      <div className="truncate text-xs text-muted">{d.village}</div>
                    </div>
                    <span className="rounded-full bg-blood-soft px-2 py-0.5 text-xs font-bold text-blood">{d.bloodGroup}</span>
                    <span className="w-16 text-right text-sm font-bold text-blood">
                      {num(d.donationCount, lang)} {lang === "bn" ? "বার" : "times"}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      </div>

      {/* Footer */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-[auto_1fr] md:items-center">
        <div className="grid grid-cols-2 gap-2.5 md:flex">
          <button onClick={shareApp} className="btn btn-soft py-3 md:px-6">
            <IconShare size={18} /> {t("shareApp")}
          </button>
          <InstallPrompt variant="button" />
        </div>
        <p className="rounded-xl border border-line bg-white/60 p-3 text-center text-[12.5px] leading-relaxed text-muted md:text-left">
          {t("disclaimer")}
        </p>
        <div className="md:col-span-2">
          <AppSupport />
        </div>
        <p className="text-center text-xs text-muted/80 md:col-span-2">
          © {lang === "bn" ? SITE.nameBn : SITE.nameEn} · {lang === "bn" ? "মানবতার জন্য" : "For humanity"} ·{" "}
          <Link href="/profile?login=1" className="underline underline-offset-2 hover:text-blood">
            {lang === "bn" ? "অ্যাডমিন লগইন" : "Admin login"}
          </Link>
        </p>
      </section>
    </div>
  );
}
