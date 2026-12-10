"use client";

import type { ReactNode } from "react";
import { daysBetween, isAvailable, normalizePhone, telLink, todayISO, type Donor } from "@/lib/data";
import { fmtDate, num, useI18n } from "@/lib/i18n";
import { GroupBadge, WhatsAppLink } from "./ui";
import { IconMap, IconPhone } from "./Icons";
import { useLocationLabel } from "./LocationPicker";
import { SITE } from "@/config/site";

/** Team members with a set photo (only the app support person for now) */
function teamPhoto(phone?: string) {
  const s = SITE.team.appSupport;
  return phone && normalizePhone(phone) === s.phone ? s.photo : undefined;
}

export function DonorCard({ donor, actions }: { donor: Donor; actions?: ReactNode }) {
  const { t, lang } = useI18n();
  const locLabel = useLocationLabel();
  const today = todayISO();
  const ok = isAvailable(donor, today);
  const left = !ok && !donor.paused ? daysBetween(today, donor.availableFrom) : 0;
  const photo = teamPhoto(donor.phone);

  return (
    <article className="card p-3.5">
      <div className="flex gap-3">
        {photo ? (
          <span className="relative h-12 w-12 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt={donor.name} width={48} height={48} className="h-12 w-12 rounded-full object-cover ring-2 ring-blood/15" />
            <span className="absolute -bottom-1 -right-1.5 rounded-full bg-blood px-1.5 py-px text-[10.5px] font-bold leading-4 text-white ring-2 ring-white">
              {donor.bloodGroup}
            </span>
          </span>
        ) : (
          <GroupBadge group={donor.bloodGroup} />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-[16px] font-bold leading-snug [overflow-wrap:anywhere]">{donor.name}</h3>
            {ok ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 text-xs font-semibold text-ok">
                <span className="pulse-dot relative h-2 w-2 rounded-full bg-ok text-ok" />
                {t("available")}
              </span>
            ) : donor.paused ? (
              <span className="shrink-0 rounded-full bg-line/70 px-2.5 py-1 text-xs font-semibold text-muted">{t("paused")}</span>
            ) : (
              <span className="shrink-0 rounded-full bg-wait-soft px-2.5 py-1 text-xs font-semibold text-wait">
                {num(left, lang)} {t("daysLeft")}
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-start gap-1 text-[13px] leading-snug text-muted">
            <IconMap size={14} className="mt-0.5 shrink-0" />
            <span>{locLabel(donor)}</span>
          </p>
        </div>
      </div>
      {/* Clear numbers: last donation, next possible date, total times */}
      <div className={`mt-3 grid gap-2 ${!ok && !donor.paused ? "grid-cols-3" : "grid-cols-2"}`}>
        <div className="rounded-xl bg-paper px-2.5 py-2">
          <div className="text-[11.5px] text-muted">{lang === "bn" ? "শেষ রক্তদান" : "Last given"}</div>
          <div className="text-[14px] font-bold leading-tight">
            {donor.lastDonation ? fmtDate(donor.lastDonation, lang) : lang === "bn" ? "দেননি" : "Never"}
          </div>
        </div>
        {!ok && !donor.paused && (
          <div className="rounded-xl bg-wait-soft px-2.5 py-2">
            <div className="text-[11.5px] text-wait">{lang === "bn" ? "আবার পারবেন" : "Can give from"}</div>
            <div className="text-[14px] font-bold leading-tight text-wait">{fmtDate(donor.availableFrom, lang)}</div>
          </div>
        )}
        <div className="rounded-xl bg-blood-soft px-2.5 py-2">
          <div className="text-[11.5px] text-blood-dark">{lang === "bn" ? "মোট রক্তদান" : "Total given"}</div>
          <div className="text-[14px] font-bold leading-tight text-blood">
            <span className="text-[20px]">{num(donor.donationCount || 0, lang)}</span> {lang === "bn" ? "বার" : donor.donationCount === 1 ? "time" : "times"}
          </div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <a href={telLink(donor.phone)} className="btn btn-primary flex-1 py-2">
          <IconPhone size={18} /> <span className="tabular-nums">{donor.phone}</span>
        </a>
        {donor.whatsapp && <WhatsAppLink phone={donor.phone} />}
      </div>
      {actions && <div className="mt-2 flex flex-wrap gap-2 border-t border-line pt-2">{actions}</div>}
    </article>
  );
}
