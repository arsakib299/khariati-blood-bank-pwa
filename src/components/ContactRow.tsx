"use client";

import { SITE } from "@/config/site";
import { telLink } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { IconPhone } from "./Icons";
import { WhatsAppLink } from "./ui";

/** 01712345678 → 01712-345678 */
export function fmtPhone(p: string) {
  return /^01\d{9}$/.test(p) ? `${p.slice(0, 5)}-${p.slice(5)}` : p;
}

/** One person / number: tap the number or the red button to call, green button for WhatsApp */
export function ContactRow({
  name,
  phone,
  sub,
  whatsapp,
  icon,
  photo,
}: {
  name: string;
  phone: string;
  sub?: string;
  whatsapp?: boolean;
  icon?: string;
  photo?: string;
}) {
  const { t } = useI18n();
  if (photo) {
    // Person with a photo: the name gets the whole width (always one full line), buttons sit beside the number
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={name} width={52} height={52} className="h-[52px] w-[52px] shrink-0 rounded-full object-cover ring-2 ring-blood/15" />
        <div className="min-w-0 flex-1">
          <div className="whitespace-nowrap text-[clamp(13px,4vw,15px)] font-bold leading-snug">{name}</div>
          {sub && <div className="truncate text-[12.5px] text-muted">{sub}</div>}
          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <a href={telLink(phone)} className="whitespace-nowrap text-[14px] font-semibold tabular-nums text-blood hover:underline">
              {fmtPhone(phone)}
            </a>
            <div className="flex shrink-0 gap-2">
              <a href={telLink(phone)} className="btn btn-primary h-10 w-10 p-0" aria-label={t("call")}>
                <IconPhone size={17} />
              </a>
              {whatsapp && <WhatsAppLink phone={phone} size="sm" />}
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#e0303a] to-blood-dark text-[17px] font-bold text-white">
        {icon ?? name.trim().charAt(0)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-bold leading-snug">{name}</div>
        {sub && <div className="truncate text-[12.5px] text-muted">{sub}</div>}
        <a href={telLink(phone)} className="text-[14px] font-semibold tabular-nums text-blood hover:underline">
          {fmtPhone(phone)}
        </a>
      </div>
      <a href={telLink(phone)} className="btn btn-primary h-10 shrink-0 px-3 text-sm" aria-label={t("call")}>
        <IconPhone size={17} />
        <span className="hidden sm:inline">{t("call")}</span>
      </a>
      {whatsapp && <WhatsAppLink phone={phone} size="sm" />}
    </div>
  );
}

/** "Emergency blood — call us" box with the blood bank's own people (from the database) */
export function BloodHelpCard({ people }: { people: { id: string; name: string; phone: string; area?: string; whatsapp?: boolean }[] }) {
  const { lang } = useI18n();
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-2 bg-gradient-to-r from-blood to-blood-dark px-4 py-3 text-white">
        <span className="text-lg">🩸</span>
        <h2 className="text-[16px] font-bold">{lang === "bn" ? "জরুরি রক্তের প্রয়োজনে যোগাযোগ" : "Need blood urgently? Call us"}</h2>
      </div>
      <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
        {people.map((m) => (
          <ContactRow key={m.id} name={m.name} phone={m.phone} whatsapp={m.whatsapp} sub={m.area || SITE[lang === "bn" ? "nameBn" : "nameEn"]} />
        ))}
      </div>
    </section>
  );
}

/** "Problem using the app? Contact" */
export function AppSupport() {
  const { lang } = useI18n();
  const s = SITE.team.appSupport;
  return (
    <section className="rounded-2xl border border-dashed border-line bg-white/70 p-3">
      <p className="mb-2 px-1 text-[13px] font-semibold text-muted">
        🛠️ {lang === "bn" ? "অ্যাপ ব্যবহারে কোনো সমস্যা হলে যোগাযোগ করুন" : "Problem using the app? Contact"}
      </p>
      <ContactRow name={s.name} phone={s.phone} whatsapp={s.whatsapp} photo={s.photo} />
    </section>
  );
}
