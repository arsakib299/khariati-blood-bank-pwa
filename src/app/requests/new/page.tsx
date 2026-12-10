"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { SITE, type BloodGroup } from "@/config/site";
import { createRequest, normalizePhone, sendNotify, todayISO, type GeoPoint } from "@/lib/data";
import { useAuth, emailToPhone } from "@/lib/auth";
import { useGeo } from "@/lib/geo";
import { num, useI18n } from "@/lib/i18n";
import { Busy, BloodGroupPicker, Field, Notice, Spinner, WhatsAppCheckbox } from "@/components/ui";
import { DatePicker } from "@/components/DatePicker";
import { IconMap } from "@/components/Icons";
import dynamic from "next/dynamic";

const MapPicker = dynamic(() => import("@/components/Map").then((m) => m.MapPicker), { ssr: false });

const PROBLEMS: { bn: string; en: string }[] = [
  { bn: "সিজারিয়ান অপারেশন", en: "C-section" },
  { bn: "অপারেশন", en: "Operation" },
  { bn: "দুর্ঘটনা / আঘাত", en: "Accident / injury" },
  { bn: "থ্যালাসেমিয়া", en: "Thalassemia" },
  { bn: "রক্তস্বল্পতা", en: "Anaemia" },
  { bn: "ডেঙ্গু", en: "Dengue" },
  { bn: "কিডনি ডায়ালাইসিস", en: "Kidney dialysis" },
  { bn: "ক্যান্সার", en: "Cancer" },
  { bn: "প্রসবকালীন জটিলতা", en: "Pregnancy complication" },
];

export default function NewRequestPage() {
  const { t, lang } = useI18n();
  const { ready, user, donor, ensureUid } = useAuth();
  const geo = useGeo();
  const router = useRouter();

  const [group, setGroup] = useState("");
  const [bags, setBags] = useState(1);
  const [hospital, setHospital] = useState("");
  const [district, setDistrict] = useState<number>(SITE.home.district);
  const [needDate, setNeedDate] = useState("");
  const [phone, setPhone] = useState("");
  const [requesterName, setRequesterName] = useState("");
  const [editMe, setEditMe] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [patient, setPatient] = useState("");
  const [reason, setReason] = useState("");
  const [loc, setLoc] = useState<GeoPoint | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<{ id: string; count: number | null } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- default date is client time
    setNeedDate((d) => d || todayISO());
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill contact once the user is known
    setPhone((p) => p || donor?.phone || emailToPhone(user?.email) || "");
    setRequesterName((n) => n || donor?.name || user?.displayName || "");
    if (donor?.whatsapp) setWhatsapp(true);
  }, [donor, user]);

  if (!ready) return <Spinner />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const p = normalizePhone(phone);
    if (!group) return setErr(t("bloodGroup") + ": " + t("required"));
    if (!hospital.trim()) return setErr((lang === "bn" ? "কোথায় লাগবে" : "Where needed") + ": " + t("required"));
    if (!needDate) return setErr(t("needDate") + ": " + t("required"));
    if (!requesterName.trim()) return setErr((lang === "bn" ? "আপনার নাম" : "Your name") + ": " + t("required"));
    if (!p) return setErr(t("invalidPhone"));
    setBusy(true);
    try {
      // No login needed in an emergency: a hidden account is used if nobody is logged in
      const me = await ensureUid();
      const id = await createRequest(me.uid, {
        bloodGroup: group as BloodGroup,
        bags,
        hospital: hospital.trim().slice(0, 150),
        district,
        needDate: needDate || todayISO(),
        phone: p,
        whatsapp,
        requesterName: requesterName.trim().slice(0, 80),
        patientName: patient.trim().slice(0, 80),
        reason: reason.trim().slice(0, 120),
        note: note.trim().slice(0, 300),
        location: loc,
      });
      const count = await sendNotify(me.token, "blood", id);
      setResult({ id, count });
    } catch (e) {
      console.error(e);
      setErr(t("somethingWrong"));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div className="card grid gap-3 p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ok-soft text-3xl">✓</div>
        <h1 className="text-xl font-bold">{t("requestPosted")}</h1>
        {result.count !== null && (
          <p className="text-muted">
            <b className="text-ink">{num(result.count, lang)}</b> {t("notifiedDonors")}
          </p>
        )}
        <p className="text-[13px] text-muted">
          {lang === "bn"
            ? "রক্ত না পেলে ৩ ঘণ্টা পর \"আমার অনুরোধ\" থেকে 🔔 চেপে আবার খবর পাঠান।"
            : "No blood yet? After 3 hours tap 🔔 in \"My requests\" to alert again."}
        </p>
        <button onClick={() => router.push(`/donors?g=${encodeURIComponent(group)}&d=${district}`)} className="btn btn-primary py-3">
          {t("matchingDonors")}
        </button>
        <button onClick={() => router.push("/my-requests")} className="btn btn-outline">
          📋 {lang === "bn" ? "আমার অনুরোধ (কয় ব্যাগ পাওয়া গেছে জানান)" : "My requests (update bags found)"}
        </button>
      </div>
    );
  }

  const districts = geo?.sortedDistricts(lang) ?? [];

  const bn = lang === "bn";
  // Logged in and we already know the name + number → no need to type them again
  const knowMe = Boolean(user && requesterName && normalizePhone(phone)) && !editMe;

  return (
    <form onSubmit={submit} className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-4">
      <h1 className="text-2xl font-bold">{t("newRequest")}</h1>

      {/* 1. Patient */}
      <section className="card grid grid-cols-1 gap-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-bold">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-blood text-xs text-white">১</span>
          {bn ? "রোগীর তথ্য" : "Patient"}
        </h2>
        <div>
          <span className="label">{t("bloodGroup")} *</span>
          <BloodGroupPicker value={group} onChange={setGroup} />
        </div>
        <div>
          <span className="label">{t("bags")}</span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setBags((b) => Math.max(1, b - 1))} className="btn btn-outline h-11 w-11 p-0 text-xl">
              −
            </button>
            <span className="w-10 text-center text-2xl font-bold tabular-nums">{num(bags, lang)}</span>
            <button type="button" onClick={() => setBags((b) => Math.min(10, b + 1))} className="btn btn-outline h-11 w-11 p-0 text-xl">
              +
            </button>
          </div>
        </div>
        <Field label={t("patientName")}>
          <input className="input" value={patient} onChange={(e) => setPatient(e.target.value)} maxLength={80} />
        </Field>
        <div>
          <span className="label">{t("problem")}</span>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {PROBLEMS.map((p) => (
              <button
                type="button"
                key={p.en}
                onClick={() => setReason(p[lang])}
                className={`chip text-[13px] ${reason === p[lang] ? "chip-on" : ""}`}
              >
                {p[lang]}
              </button>
            ))}
          </div>
          <input
            className="input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={120}
            placeholder={bn ? "উপরে না থাকলে এখানে লিখুন" : "Not listed? Type it here"}
          />
        </div>
      </section>

      {/* 2. Where & when */}
      <section className="card grid grid-cols-1 gap-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-bold">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-blood text-xs text-white">২</span>
          {bn ? "কোথায় ও কবে লাগবে" : "Where & when"}
        </h2>
        <div>
          <span className="label">{bn ? "কোথায় লাগবে (হাসপাতাল) *" : "Where is it needed (hospital) *"}</span>
          <div className="flex gap-2">
            <input
              className="input"
              list="hospitals"
              value={hospital}
              onChange={(e) => setHospital(e.target.value)}
              maxLength={150}
              placeholder={bn ? "হাসপাতালের নাম লিখুন" : "Hospital name"}
            />
            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              aria-label={bn ? "ম্যাপ থেকে জায়গা বেছে নিন" : "Choose on map"}
              title={bn ? "ম্যাপ থেকে জায়গা বেছে নিন" : "Choose on map"}
              className={`grid h-[46px] w-12 shrink-0 place-items-center rounded-xl border transition ${
                loc ? "border-blood bg-blood text-white" : showMap ? "border-blood bg-blood-soft text-blood" : "border-line bg-white text-blood"
              }`}
            >
              <IconMap size={22} />
            </button>
          </div>
          <datalist id="hospitals">
            {SITE.popularHospitals.map((h) => (
              <option key={h.en} value={h[lang]} />
            ))}
          </datalist>
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
            {SITE.popularHospitals.map((h) => (
              <button
                type="button"
                key={h.en}
                onClick={() => {
                  setHospital(h[lang]);
                  setDistrict(h.district);
                  if (h.lat && h.lng) setLoc({ lat: h.lat, lng: h.lng });
                }}
                className={`chip text-xs ${hospital === h[lang] ? "chip-on" : ""}`}
              >
                {h[lang]}
              </button>
            ))}
          </div>
          {loc && !showMap && (
            <p className="mt-2 text-[13px] font-semibold text-ok">
              ✓ {bn ? "ম্যাপে জায়গা দেওয়া হয়েছে" : "Place marked on the map"}{" "}
              <button type="button" onClick={() => setShowMap(true)} className="font-normal text-muted underline">
                {bn ? "দেখুন/বদলান" : "view/change"}
              </button>
            </p>
          )}
          {showMap && (
            <div className="mt-3">
              <MapPicker value={loc} onChange={setLoc} />
            </div>
          )}
        </div>
        <Field label={t("district")}>
          <select className="input" value={district} onChange={(e) => setDistrict(Number(e.target.value))}>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d[lang]}
              </option>
            ))}
          </select>
        </Field>
        <div>
          <span className="label">{t("needDate")} *</span>
          <DatePicker
            value={needDate}
            onChange={setNeedDate}
            min={todayISO()}
            quick={["today", "tomorrow", "dayAfter"]}
            title={bn ? "কবে রক্ত লাগবে?" : "When is blood needed?"}
          />
        </div>
      </section>

      {/* 3. Who is asking */}
      <section className="card grid grid-cols-1 gap-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-bold">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-blood text-xs text-white">৩</span>
          {bn ? "আপনার তথ্য (যিনি রক্ত চাইছেন)" : "Your details (person asking)"}
        </h2>
        {knowMe ? (
          <div className="flex items-center gap-3 rounded-2xl bg-ok-soft p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ok text-white">✓</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">{requesterName}</div>
              <div className="text-[13px] tabular-nums text-ok">{phone}</div>
            </div>
            <button type="button" onClick={() => setEditMe(true)} className="text-sm font-semibold text-muted underline">
              {bn ? "বদলান" : "Change"}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={(bn ? "আপনার নাম" : "Your name") + " *"}>
                <input className="input" value={requesterName} onChange={(e) => setRequesterName(e.target.value)} maxLength={80} autoComplete="name" />
              </Field>
              <Field label={(bn ? "আপনার মোবাইল নাম্বার" : "Your mobile number") + " *"}>
                <input className="input tabular-nums" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" autoComplete="tel" />
              </Field>
            </div>
            <p className="-mt-2 text-xs text-muted">
              {bn ? "রক্তদাতারা এই নাম্বারে ফোন করবেন।" : "Donors will call this number."}
            </p>
          </>
        )}
        <WhatsAppCheckbox checked={whatsapp} onChange={setWhatsapp} />
        <Field label={t("note")}>
          <textarea className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        </Field>
      </section>

      {err && <Notice tone="error">{err}</Notice>}
      <button className="btn btn-primary py-4 text-[17px]" disabled={busy}>
        <Busy on={busy}>{t("postRequest")}</Busy>
      </button>
    </form>
  );
}
