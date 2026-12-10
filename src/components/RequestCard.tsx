"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { daysBetween, isExpired, telLink, todayISO, type BloodRequest } from "@/lib/data";
import { useGeo } from "@/lib/geo";
import { fmtDate, num, useI18n } from "@/lib/i18n";
import { SITE } from "@/config/site";
import { directionsUrl } from "@/lib/maps";
import { IconCalendar, IconMap, IconPhone, IconShare } from "./Icons";
import { WhatsAppLink } from "./ui";

export function requestShareText(r: BloodRequest, lang: "bn" | "en", districtName?: string) {
  const url = typeof location !== "undefined" ? `${location.origin}/requests#${r.id}` : "";
  const map = r.location ? `\n📍 ${directionsUrl(r.location)}` : "";
  return lang === "bn"
    ? `🩸 জরুরি ${r.bloodGroup} রক্ত দরকার\n` +
        (r.patientName ? `👤 ${r.patientName}\n` : "") +
        `🏥 ${r.hospital}${districtName ? `, ${districtName}` : ""}\n` +
        `🧪 ${num(r.bags, "bn")} ব্যাগ · 📅 ${fmtDate(r.needDate, "bn")}\n` +
        (r.reason ? `ℹ️ ${r.reason}\n` : "") +
        `📞 ${r.requesterName ? r.requesterName + ", " : ""}${r.phone}${map}\n\n${SITE.nameBn}\n${url}`
    : `🩸 Urgent: ${r.bloodGroup} blood needed\n` +
        (r.patientName ? `👤 ${r.patientName}\n` : "") +
        `🏥 ${r.hospital}${districtName ? `, ${districtName}` : ""}\n` +
        `🧪 ${r.bags} bag(s) · 📅 ${fmtDate(r.needDate, "en")}\n` +
        (r.reason ? `ℹ️ ${r.reason}\n` : "") +
        `📞 ${r.requesterName ? r.requesterName + ", " : ""}${r.phone}${map}\n\n${SITE.nameEn}\n${url}`;
}

export function requestMapUrl(r: BloodRequest, districtName?: string) {
  if (r.location) return directionsUrl(r.location);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.hospital} ${districtName ?? ""}`)}`;
}

export function RequestCard({ r, actions, compact }: { r: BloodRequest; actions?: ReactNode; compact?: boolean }) {
  const { t, lang } = useI18n();
  const geo = useGeo();
  const today = todayISO();
  const diff = daysBetween(today, r.needDate);
  const expired = isExpired(r, today);
  const done = r.status === "done" || expired; // nothing more to do on this card
  const urgent = !done && diff <= 1;
  const districtName = geo?.district(r.district)?.[lang];

  async function share() {
    const text = requestShareText(r, lang, districtName);
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {
        /* cancelled */
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    }
  }

  return (
    <article id={r.id} className={`card flex scroll-mt-24 flex-col p-4 sm:p-5 ${done ? "opacity-70" : ""}`}>
      {/* Top: group + status */}
      <div className="flex items-start justify-between gap-2">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#e0303a] to-blood-dark text-lg font-bold text-white shadow-[0_6px_16px_-6px_rgba(193,18,31,0.7)]">
          {r.bloodGroup}
        </span>
        {expired ? (
          <span className="rounded-full bg-line px-2.5 py-1 text-xs font-semibold text-muted">⌛ {lang === "bn" ? "মেয়াদ শেষ" : "Expired"}</span>
        ) : done ? (
          <span className="rounded-full bg-ok-soft px-2.5 py-1 text-xs font-semibold text-ok">✓ {t("done")}</span>
        ) : urgent ? (
          <span className="rounded-full bg-blood-soft px-2.5 py-1 text-xs font-semibold text-blood">{t("urgent")}</span>
        ) : null}
      </div>

      {/* Who & where */}
      <h3 className="mt-3 text-[18px] font-bold leading-snug">{r.patientName || (lang === "bn" ? "রোগী" : "Patient")}</h3>
      <a
        href={requestMapUrl(r, districtName)}
        target="_blank"
        rel="noreferrer"
        className="mt-1 flex items-start gap-1.5 text-[14px] leading-snug text-muted hover:text-blood"
      >
        <IconMap size={16} className="mt-0.5 shrink-0 text-blood" />
        <span>
          {r.hospital}
          {districtName && `, ${districtName}`}
        </span>
      </a>

      {/* Problem */}
      {r.reason && (
        <p className="mt-3 rounded-lg bg-[#fff8e1] px-3 py-2 text-[13.5px] font-medium text-[#8a5a00]">{r.reason}</p>
      )}
      {!compact && r.note && <p className="mt-2 text-[13px] text-ink/75">{r.note}</p>}

      {/* Date & bags */}
      <div className="mt-3 flex items-center justify-between text-[14px] font-semibold">
        <span className="flex items-center gap-1.5">
          <IconCalendar size={16} className="text-muted" />
          {diff === 0 ? t("today") : fmtDate(r.needDate, lang)}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blood-soft px-3 py-1 text-blood">
          <span className="text-[13px]">🩸</span>
          <span className="text-[22px] font-bold leading-none tabular-nums">{num(r.bags, lang)}</span>
          <span className="text-[15px] font-semibold">{t("bagsUnit")}</span>
        </span>
      </div>
      {!done && (r.bagsFilled ?? 0) > 0 && (
        <div className="mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-ok" style={{ width: `${((r.bagsFilled ?? 0) / r.bags) * 100}%` }} />
          </div>
          <p className="mt-1 text-[13px] font-semibold text-wait">
            ⏳ {lang === "bn" ? `আর ${num(r.bags - (r.bagsFilled ?? 0), "bn")} ব্যাগ লাগবে` : `${r.bags - (r.bagsFilled ?? 0)} more bag(s) needed`}
          </p>
        </div>
      )}

      <div className="flex-1" />

      {!done && r.requesterName && (
        <p className="mt-3 text-[13px] text-muted">
          {lang === "bn" ? "যোগাযোগ:" : "Contact:"} <span className="font-semibold text-ink">{r.requesterName}</span>
        </p>
      )}
      {!done && (
        <div className="mt-4 flex gap-2">
          <a href={telLink(r.phone)} className="btn flex-1 bg-ink py-2.5 text-white hover:bg-ink/90">
            <IconPhone size={18} /> {t("call")}
          </a>
          {r.whatsapp && <WhatsAppLink phone={r.phone} />}
          <a
            href={requestMapUrl(r, districtName)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline px-3 py-2 text-blood"
            aria-label={t("map")}
            title={t("map")}
          >
            <IconMap size={19} />
          </a>
          <button onClick={share} className="btn btn-outline px-3 py-2" aria-label={t("share")}>
            <IconShare size={18} />
          </button>
        </div>
      )}
      {!compact && !done && (
        <Link href={`/donors?g=${encodeURIComponent(r.bloodGroup)}&d=${r.district}`} className="mt-2.5 block text-center text-sm font-semibold text-blood">
          {t("matchingDonors")} →
        </Link>
      )}
      {actions && <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">{actions}</div>}
    </article>
  );
}
