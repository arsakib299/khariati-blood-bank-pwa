"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listContacts, type EmergencyContact } from "@/lib/data";
import { SITE } from "@/config/site";
import { useI18n } from "@/lib/i18n";
import { Logo } from "./Icons";
import { ContactRow } from "./ContactRow";

/** Shown to everyone (except admins) while the app is in maintenance mode */
export function Maintenance() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const s = SITE.team.appSupport;
  const [team, setTeam] = useState<EmergencyContact[]>([]);
  useEffect(() => {
    listContacts()
      .then((l) => setTeam(l.filter((c) => c.category === "blood")))
      .catch(() => {});
  }, []);
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col items-center justify-center gap-5 px-2 py-10 text-center">
      <div className="relative">
        <Logo size={96} />
        <span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-white text-xl shadow-md">🛠️</span>
      </div>
      <div>
        <h1 className="text-[26px] font-bold leading-tight">{bn ? "রক্ষণাবেক্ষণের কাজ চলছে" : "We are doing some maintenance"}</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-muted">
          {bn
            ? "অ্যাপটি আরও ভালো করার কাজ চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন। অসুবিধার জন্য দুঃখিত।"
            : "We are improving the app. Please try again a little later. Sorry for the trouble."}
        </p>
      </div>
      <div className="flex items-center gap-2 rounded-full bg-wait-soft px-4 py-2 text-sm font-semibold text-wait">
        <span className="h-4 w-4 animate-spin rounded-full border-[2.5px] border-current border-r-transparent" />
        {bn ? "শীঘ্রই ফিরে আসছি" : "Back soon"}
      </div>
      <div className="w-full rounded-2xl border border-blood/20 bg-blood-soft/50 p-3 text-left">
        <p className="mb-2 px-1 text-[13.5px] font-semibold text-blood-dark">
          🩸 {bn ? "জরুরি রক্ত লাগলে সরাসরি ফোন করুন" : "Need blood urgently? Call directly"}
        </p>
        <div className="grid gap-2">
          {team.length > 0 ? (
            team.map((c) => <ContactRow key={c.id} name={c.name} phone={c.phone} whatsapp={c.whatsapp} />)
          ) : (
            <ContactRow name={s.name} phone={s.phone} whatsapp={s.whatsapp} photo={s.photo} />
          )}
        </div>
      </div>
      <Link href="/profile?login=1" className="text-xs text-muted underline underline-offset-2">
        {bn ? "অ্যাডমিন লগইন" : "Admin login"}
      </Link>
    </div>
  );
}
