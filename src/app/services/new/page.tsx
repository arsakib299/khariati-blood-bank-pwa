"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { SITE } from "@/config/site";
import { createServiceRequest, getSettings, type ServiceAreas, listContacts, normalizePhone, sendNotify, type EmergencyContact, type GeoPoint, type ServiceType, type Village } from "@/lib/data";
import { emailToPhone, useAuth } from "@/lib/auth";
import { useGeo } from "@/lib/geo";
import { num, useI18n } from "@/lib/i18n";
import { Busy, Field, Notice, Spinner, WhatsAppCheckbox } from "@/components/ui";
import { ContactRow } from "@/components/ContactRow";
import { LocationPicker, type Loc } from "@/components/LocationPicker";
import dynamic from "next/dynamic";

const MapPicker = dynamic(() => import("@/components/Map").then((m) => m.MapPicker), { ssr: false });

export default function NewServicePage() {
  const { t, lang } = useI18n();
  const { ready, user, donor, ensureUid } = useAuth();
  const geo = useGeo();
  const router = useRouter();

  const [type, setType] = useState<ServiceType>("oxygen");
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [upazila, setUpazila] = useState<number>(SITE.home.upazila);
  const [oxVillage, setOxVillage] = useState("");
  const [villages, setVillages] = useState<Village[]>(SITE.oxygenVillages.map((v) => ({ ...v })));
  const [allAreas, setAllAreas] = useState<ServiceAreas>({ oxygen: false, grave: false });
  const [area, setArea] = useState<Loc>({ district: SITE.home.district, upazila: SITE.home.upazila, union: 0 });
  const [loc, setLoc] = useState<GeoPoint | null>(null);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState(false);
  const [requesterName, setRequesterName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<{ id: string; count: number | null } | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("type");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read type from the link once
    if (q === "grave" || q === "oxygen") setType(q);
  }, []);

  useEffect(() => {
    getSettings().then((st) => {
      setVillages(st.oxygenVillages);
      setAllAreas(st.allAreas);
    });
    listContacts()
      .then(setContacts)
      .catch(() => setContacts([]));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill contact once the user is known
    setPhone((p) => p || donor?.phone || emailToPhone(user?.email) || "");
    setRequesterName((n) => n || donor?.name || user?.displayName || "");
    if (donor?.whatsapp) setWhatsapp(true);
    // The member's own address goes into the area fields (they can still change it)
    if (donor) {
      if (donor.upazila) setUpazila(donor.upazila);
      if (donor.district && donor.upazila) setArea((a) => (a.upazila === SITE.home.upazila && a.district === SITE.home.district ? { district: donor.district, upazila: donor.upazila, union: 0 } : a));
    }
  }, [donor, user]);

  // Oxygen village list: pick the member's own village if it is one of them
  useEffect(() => {
    const v = donor?.village?.trim().toLowerCase();
    if (!v) return;
    const hit = villages.find((x) => x.bn.trim().toLowerCase() === v || x.en.trim().toLowerCase() === v);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill once both are known
    if (hit) setOxVillage((cur) => cur || hit[lang]);
  }, [donor, villages, lang]);

  if (!ready) return <Spinner />;

  const isOxygen = type === "oxygen";
  // Admin opened this service to every area: people choose district + upazila themselves
  const anyArea = allAreas[type];
  const villageMode = isOxygen && !anyArea;
  // Oxygen only in the service area; grave digging in our district(s)
  const upazilaIds: number[] = isOxygen
    ? [SITE.home.upazila]
    : (geo?.upazilas.filter((u) => (SITE.priorityDistricts as readonly number[]).includes(u.parent)).map((u) => u.id) ?? []);
  const upazilaOpts = upazilaIds
    .map((id) => geo?.upazila(id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .sort((a, b) => {
      const pa = (SITE.priorityUpazilas as readonly number[]).indexOf(a.id);
      const pb = (SITE.priorityUpazilas as readonly number[]).indexOf(b.id);
      return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb) || a[lang].localeCompare(b[lang]);
    });
  const selectedUpazila = upazilaIds.includes(upazila) ? upazila : upazilaIds[0] ?? SITE.home.upazila;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const p = normalizePhone(phone);
    if (anyArea && !area.upazila) return setErr(t("upazila") + ": " + t("required"));
    if (villageMode && !oxVillage) return setErr(t("village") + ": " + t("required"));
    if (isOxygen && !loc) return setErr(lang === "bn" ? "ম্যাপে বাড়ির জায়গা দেখান (অথবা \"আমার বর্তমান লোকেশন\" চাপুন)" : "Mark the house on the map (or tap \"Use my current location\")");
    if (!place.trim()) return setErr(t("place") + ": " + t("required"));
    if (!requesterName.trim()) return setErr((lang === "bn" ? "আপনার নাম" : "Your name") + ": " + t("required"));
    if (!p) return setErr(t("invalidPhone"));
    setBusy(true);
    try {
      // No login needed: a hidden account is created in the background if required
      const me = await ensureUid();
      const id = await createServiceRequest(me.uid, {
        type,
        name: name.trim().slice(0, 80),
        place: (villageMode ? `${oxVillage}, ${place.trim()}` : place.trim()).slice(0, 150),
        upazila: anyArea ? area.upazila : selectedUpazila,
        phone: p,
        whatsapp,
        requesterName: requesterName.trim().slice(0, 80),
        note: note.trim().slice(0, 300),
        location: loc,
      });
      const count = await sendNotify(me.token, "service", id);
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
      <div className="card mx-auto grid w-full max-w-md grid-cols-1 gap-3 p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ok-soft text-3xl">✓</div>
        <h1 className="text-xl font-bold">{t("requestSent")}</h1>
        {result.count !== null && (
          <p className="text-muted">
            <b className="text-ink">{num(result.count, lang)}</b> {t("peopleNotified")}
          </p>
        )}
        <p className="text-sm text-muted">{lang === "bn" ? "দেরি হলে নিচের নাম্বারগুলোতে সরাসরি ফোন করুন।" : "If it takes long, call the numbers directly."}</p>
        <button onClick={() => router.push(`/services#${result.id}`)} className="btn btn-primary py-3">
          {t("ourPeople")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-4">
      <h1 className="text-2xl font-bold">{t("askService")}</h1>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["oxygen", "🫁", t("oxygenTitle")],
            ["grave", "🤲", t("graveTitle")],
          ] as const
        ).map(([k, e, label]) => (
          <button
            type="button"
            key={k}
            onClick={() => setType(k)}
            className={`flex flex-col items-center gap-1 rounded-2xl border p-3 font-semibold transition ${
              type === k ? "border-blood bg-blood-soft text-blood-dark" : "border-line bg-white"
            }`}
          >
            <span className="text-3xl">{e}</span>
            <span className="text-sm">{label}</span>
          </button>
        ))}
      </div>

      {/* Call our people directly — fastest in an emergency */}
      <section className="card overflow-hidden">
        <div className="flex items-center gap-2 bg-gradient-to-r from-blood to-blood-dark px-4 py-3 text-white">
          <span className="text-lg">📞</span>
          <h2 className="text-[15px] font-bold">
            {lang === "bn"
              ? `${isOxygen ? "অক্সিজেনের" : "কবর খোঁড়ার"} জন্য সরাসরি ফোন করুন`
              : `Call directly for ${isOxygen ? "oxygen" : "grave digging"}`}
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
          {contacts
            .filter((c) => c.category === type)
            .map((m) => (
              <ContactRow key={m.id} name={m.name} phone={m.phone} whatsapp={m.whatsapp} sub={m.area} />
            ))}
        </div>
      </section>

      <p className="px-1 text-center text-sm font-semibold text-muted">
        {lang === "bn" ? "অথবা নিচের ফর্মে খবর পাঠান 👇" : "Or send a request with the form below 👇"}
      </p>

      <div className="card grid grid-cols-1 gap-4 p-4 sm:p-6">
        {villageMode && (
          <Notice>
            📍 {t("oxygenOnlyHere")}: <b>{villages.map((v) => v[lang]).join(", ")}</b>
          </Notice>
        )}
        <Field label={isOxygen ? t("patientName") : t("deceasedName")}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        {anyArea && <LocationPicker value={area} onChange={setArea} mode="form" showUnion={false} />}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {anyArea ? null : isOxygen ? (
            <Field label={t("village")}>
              <select className="input" value={oxVillage} onChange={(e) => setOxVillage(e.target.value)}>
                <option value="">{t("select")}</option>
                {villages.map((v) => (
                  <option key={v.en} value={v[lang]}>
                    {v[lang]}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label={t("upazila")}>
              <select className="input" value={selectedUpazila} onChange={(e) => setUpazila(Number(e.target.value))}>
                {upazilaOpts.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u[lang]}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label={(lang === "bn" ? "আপনার নাম" : "Your name") + " *"}>
            <input className="input" value={requesterName} onChange={(e) => setRequesterName(e.target.value)} maxLength={80} autoComplete="name" />
          </Field>
          <Field label={(lang === "bn" ? "আপনার মোবাইল নাম্বার" : "Your mobile number") + " *"}>
            <input className="input tabular-nums" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" />
          </Field>
        </div>
        <WhatsAppCheckbox checked={whatsapp} onChange={setWhatsapp} />
        <Field label={isOxygen ? (lang === "bn" ? "বাড়ি চেনার উপায়" : "How to find the house") : t("place")}>
          <input className="input" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={150} placeholder={
              isOxygen
                ? lang === "bn" ? "যেমন: মসজিদের পাশের বাড়ি" : "e.g. house next to the mosque"
                : lang === "bn" ? "যেমন: খরিয়াটি, মসজিদের পাশের বাড়ি" : "e.g. Khariati, house next to the mosque"
            } />
        </Field>
        <div>
          <span className="label">
            {lang === "bn" ? "বাড়ি কোথায়? ম্যাপে দেখান" : "Where is the house? Show it on the map"}
            {isOxygen ? " *" : lang === "bn" ? " (ইচ্ছা হলে)" : " (optional)"}
          </span>
          <MapPicker value={loc} onChange={setLoc} />
        </div>
        <Field label={t("note")}>
          <textarea className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        </Field>
        {err && <Notice tone="error">{err}</Notice>}
        <button className="btn btn-primary py-3.5 text-[16px]" disabled={busy}>
          <Busy on={busy}>{t("askService")}</Busy>
        </button>
      </div>
    </form>
  );
}
