"use client";

import { DatePicker } from "./DatePicker";
import { useState, type FormEvent, type ReactNode } from "react";
import type { BloodGroup } from "@/config/site";
import { normalizePhone, todayISO, type Donor, type DonorInput, type Gender, type ServiceType } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { Busy, BloodGroupPicker, Field, Notice, PasswordInput, WhatsAppCheckbox } from "./ui";
import { LocationPicker, type Loc } from "./LocationPicker";
import { useGeo } from "@/lib/geo";

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="grid grid-cols-1 gap-4">
      <legend className="mb-3 flex items-center gap-2 text-[15px] font-bold text-ink">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-blood text-xs text-white">{n}</span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function DonorForm({
  initial,
  defaultPhone,
  lockPhone,
  withPassword,
  submitLabel,
  onSubmit,
}: {
  initial?: Donor | null;
  defaultPhone?: string;
  lockPhone?: boolean;
  adminMode?: boolean; // kept for callers; every form now asks the donation count
  /** New self-registration: also asks for a password */
  withPassword?: boolean;
  submitLabel: string;
  onSubmit: (d: DonorInput, extra: { password: string }) => Promise<void>;
}) {
  const { t, lang } = useI18n();
  const geo = useGeo();
  const bn = lang === "bn";
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? defaultPhone ?? "");
  const [password, setPassword] = useState("");
  const [group, setGroup] = useState<string>(initial?.bloodGroup ?? "");
  const [gender, setGender] = useState<Gender>(initial?.gender ?? "male");
  const [loc, setLoc] = useState<Loc>(
    initial
      ? { district: initial.district, upazila: initial.upazila, union: initial.union ?? 0 }
      : { district: 0, upazila: 0, union: 0 }, // nothing chosen — the person picks their own address
  );
  const [village, setVillage] = useState(initial?.village ?? "");
  const [last, setLast] = useState(initial?.lastDonation ?? "");
  const [helps, setHelps] = useState<ServiceType[]>(initial?.helps ?? []);
  const [whatsapp, setWhatsapp] = useState(initial?.whatsapp ?? false);
  const [count, setCount] = useState(String(initial?.donationCount ?? ""));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const toggleHelp = (h: ServiceType) => setHelps((x) => (x.includes(h) ? x.filter((y) => y !== h) : [...x, h]));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const p = normalizePhone(phone);
    if (!name.trim()) return setErr(t("name") + ": " + t("required"));
    if (!p) return setErr(t("invalidPhone"));
    if (withPassword && password.length < 6) return setErr(t("weakPassword"));
    if (!group) return setErr(t("bloodGroup") + ": " + t("required"));
    if (!loc.district) return setErr(t("district") + ": " + t("required"));
    if (!loc.upazila) return setErr(t("upazila") + ": " + t("required"));
    if (!loc.union && geo && geo.unionsOf(loc.upazila, lang).length > 0) return setErr(t("union") + ": " + t("required"));
    setBusy(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          phone: p,
          bloodGroup: group as BloodGroup,
          gender,
          district: loc.district,
          upazila: loc.upazila,
          union: loc.union || null,
          village: village.trim(),
          lastDonation: last || null,
          paused: initial?.paused ?? false,
          helps,
          whatsapp,
          ...(count !== "" ? { donationCount: Math.min(300, Math.max(0, Number(count) || 0)) } : {}),
        },
        { password },
      );
    } catch (e) {
      const code = (e as { code?: string }).code || "";
      if (code === "auth/email-already-in-use") setErr(t("alreadyRegistered"));
      else if (code === "auth/weak-password") setErr(t("weakPassword"));
      else {
        console.error(e);
        setErr(t("somethingWrong"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-7">
      <Section n={1} title={bn ? "আপনার পরিচয়" : "About you"}>
        <Field label={t("name") + " *"}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
        </Field>
        <div className={`grid grid-cols-1 gap-4 ${withPassword ? "sm:grid-cols-2" : ""}`}>
<div>
          <Field label={t("phone") + " *"}>
            <input
              className="input tabular-nums disabled:bg-paper disabled:text-muted"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              placeholder="01XXXXXXXXX"
              disabled={lockPhone}
              autoComplete={withPassword ? "username" : "tel"}
            />
          </Field>
            <WhatsAppCheckbox checked={whatsapp} onChange={setWhatsapp} />
          </div>
          {withPassword && (
            <Field label={t("password") + " *"}>
              <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
              <span className="mt-1 block text-xs text-muted">{t("passwordHint")}</span>
            </Field>
          )}
        </div>
        <div>
          <span className="label">{t("gender")}</span>
          <div className="grid grid-cols-2 gap-2">
            {(["male", "female"] as const).map((g) => (
              <button
                type="button"
                key={g}
                onClick={() => setGender(g)}
                className={`rounded-xl border py-2.5 font-semibold ${gender === g ? "border-blood bg-blood-soft text-blood-dark" : "border-line bg-white"}`}
              >
                {t(g)}
              </button>
            ))}
          </div>
        </div>
      </Section>

      <Section n={2} title={bn ? "রক্তের তথ্য" : "Blood details"}>
        <div>
          <span className="label">{t("bloodGroup")} *</span>
          <BloodGroupPicker value={group} onChange={setGroup} />
        </div>
        <div>
          <span className="label">{t("lastDonationQ")}</span>
          <DatePicker
            value={last}
            onChange={setLast}
            max={todayISO()}
            clearable
            placeholder={lang === "bn" ? "দেননি / মনে নেই" : "Never / don't remember"}
            title={lang === "bn" ? "শেষ কবে রক্ত দিয়েছেন?" : "When did you last give blood?"}
          />
        </div>
        <Field label={bn ? "এখন পর্যন্ত মোট কতবার রক্ত দিয়েছেন? (জানা থাকলে)" : "How many times have you given blood so far? (if you know)"}>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setCount(String(Math.max(0, (Number(count) || 0) - 1)))} className="btn btn-outline h-11 w-11 p-0 text-xl" aria-label="-">
              −
            </button>
            <input
              className="input w-24 text-center text-lg font-bold tabular-nums"
              inputMode="numeric"
              value={count}
              placeholder="0"
              onChange={(e) => setCount(e.target.value.replace(/\D/g, "").slice(0, 3))}
            />
            <button type="button" onClick={() => setCount(String(Math.min(300, (Number(count) || 0) + 1)))} className="btn btn-outline h-11 w-11 p-0 text-xl" aria-label="+">
              +
            </button>
            <span className="text-[15px] font-semibold text-muted">{bn ? "বার" : "times"}</span>
          </div>
        </Field>
      </Section>

      <Section n={3} title={bn ? "বর্তমান ঠিকানা (এখন যেখানে থাকেন)" : "Present address (where you live now)"}>
        <p className="-mt-2 rounded-xl bg-paper px-3 py-2 text-[13px] leading-snug text-muted">
          📍{" "}
          {bn
            ? "রক্ত দিতে আসার সুবিধার জন্য এখন যেখানে থাকেন সেই ঠিকানা দিন। ঠিকানা বদলালে পরে \"আমি\" পাতা থেকে বদলে নিতে পারবেন।"
            : "Give the address where you live now, so you can be reached quickly. If you move, update it later from the \"Me\" page."}
        </p>
        <LocationPicker mode="form" value={loc} onChange={setLoc} />
        <Field label={bn ? "গ্রাম / পাড়া / মহল্লা" : "Village / Area"}>
          <input className="input" value={village} onChange={(e) => setVillage(e.target.value)} maxLength={120} />
        </Field>
      </Section>

      <Section n={4} title={t("canHelp")}>
        <p className="-mt-2 text-[13px] leading-snug text-muted">
          🔒{" "}
          {bn
            ? "এখানে টিক দিলে আপনার তথ্য শুধু অ্যাডমিনের কাছে যাবে। দরকার হলে তাঁরা আপনার সাথে যোগাযোগ করবেন।"
            : "If you tick here, only the admins will see it. They will contact you when needed."}
        </p>
        <div className="grid grid-cols-1 gap-2">
          {(
            [
              ["oxygen", "🫁", t("helpOxygen")],
              ["grave", "🤲", t("helpGrave")],
            ] as const
          ).map(([k, emoji, label]) => {
            const on = helps.includes(k);
            return (
              <label
                key={k}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 transition ${
                  on ? "border-blood bg-blood-soft" : "border-line bg-white"
                }`}
              >
                <input type="checkbox" checked={on} onChange={() => toggleHelp(k)} className="h-5 w-5 accent-[#c1121f]" />
                <span className="text-xl">{emoji}</span>
                <span className="text-[14.5px] font-medium">{label}</span>
              </label>
            );
          })}
        </div>
      </Section>

      {err && <Notice tone="error">{err}</Notice>}
      <button className="btn btn-primary py-3.5 text-[16px]" disabled={busy}>
        <Busy on={busy}>{submitLabel}</Busy>
      </button>
    </form>
  );
}
