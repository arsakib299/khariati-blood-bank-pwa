"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SITE } from "@/config/site";
import {
  isServiceStale,
  getSettings,
  deleteServiceRequest,
  listContacts,
  listServiceRequests,
  setServiceStatus,
  telLink,
  type ContactCategory,
  type EmergencyContact,
  type ServiceRequest,
  type ServiceType,
  type Village,
} from "@/lib/data";
import { CATEGORIES, mapsUrl } from "@/lib/contacts";
import { directionsUrl } from "@/lib/maps";
import { firebaseReady } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { useGeo } from "@/lib/geo";
import { useI18n } from "@/lib/i18n";
import { Spinner, WhatsAppLink } from "@/components/ui";
import { BloodHelpCard, ContactRow, fmtPhone } from "@/components/ContactRow";
import { IconCheck, IconMap, IconPhone, IconSiren, IconTrash } from "@/components/Icons";

type Person = { key: string; name: string; phone: string; sub: string; whatsapp?: boolean };

export default function ServicesPage() {
  const { t, lang } = useI18n();
  const [contacts, setContacts] = useState<EmergencyContact[] | null>(null);
  const [reqs, setReqs] = useState<ServiceRequest[] | null>(null);
  const [villages, setVillages] = useState<Village[]>(SITE.oxygenVillages.map((v) => ({ ...v })));
  const [oxAll, setOxAll] = useState(false);

  useEffect(() => {
    if (!firebaseReady) return;
    listContacts()
      .then(setContacts)
      .catch(() => setContacts([]));
    getSettings().then((st) => {
      setVillages(st.oxygenVillages);
      setOxAll(st.allAreas.oxygen);
    });
    listServiceRequests()
      .then((r) => {
        setReqs(r);
        if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: "smooth" }), 150);
      })
      .catch(() => setReqs([]));
  }, []);

  // Everything below comes from the database — admins add/remove these in Admin > Numbers
  const byCat = (c: ContactCategory) => contacts?.filter((x) => x.category === c) ?? [];
  const people = (type: ServiceType): Person[] | null =>
    contacts ? byCat(type).map((c) => ({ key: c.id, name: c.name, phone: c.phone, sub: c.area, whatsapp: c.whatsapp })) : null;
  const MAIN: ContactCategory[] = ["blood", "oxygen", "grave", "fire", "ambulance", "hospital"];

  const oxygenArea = oxAll ? (lang === "bn" ? "সব এলাকা" : "All areas") : villages.map((v) => v[lang]).join(", ");
  const openReqs = reqs?.filter((r) => r.status === "open" && !isServiceStale(r)) ?? [];
  const otherContacts = contacts?.filter((c) => !MAIN.includes(c.category)) ?? [];
  const bloodTeam = byCat("blood");
  const fireAmb = [...byCat("fire"), ...byCat("ambulance")];
  const hospitals = byCat("hospital");

  return (
    <div className="grid grid-cols-1 gap-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <IconSiren className="text-blood" /> {t("emergency")}
      </h1>

      {/* Oxygen + Grave */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ServiceCard
          type="oxygen"
          emoji="🫁"
          title={t("oxygenTitle")}
          sub={t("oxygenSub")}
          note={oxygenArea ? `📍 ${t("serviceArea")}: ${oxygenArea}` : undefined}
          people={people("oxygen")}
          tone="from-sky-50 to-white border-sky-200"
        />
        <ServiceCard
          type="grave"
          emoji="🤲"
          title={t("graveTitle")}
          sub={t("graveSub")}
          people={people("grave")}
          tone="from-emerald-50 to-white border-emerald-200"
        />
      </section>

      {/* Open service requests */}
      {openReqs.length > 0 && (
        <section className="grid grid-cols-1 gap-2.5">
          <h2 className="section-title">{t("serviceOpen")}</h2>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {openReqs.map((r) => (
              <ServiceRequestCard key={r.id} r={r} onChange={(nr) => setReqs((l) => (nr ? l!.map((x) => (x.id === nr.id ? nr : x)) : l!.filter((x) => x.id !== r.id)))} />
            ))}
          </div>
        </section>
      )}

      {/* Emergency blood — our people */}
      {bloodTeam.length > 0 && <BloodHelpCard people={bloodTeam} />}

      {/* Ambulance & fire service */}
      {fireAmb.length > 0 && (
        <section className="grid grid-cols-1 gap-2.5">
          <h2 className="section-title">🚑 {lang === "bn" ? "অ্যাম্বুলেন্স ও ফায়ার সার্ভিস" : "Ambulance & fire service"}</h2>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {fireAmb.map((c) => (
              <ContactRow key={c.id} icon={c.category === "fire" ? "🚒" : "🚑"} name={c.name} sub={c.area} phone={c.phone} whatsapp={c.whatsapp} />
            ))}
          </div>
        </section>
      )}

      {/* Nearby hospitals */}
      {hospitals.length > 0 && (
        <section className="grid grid-cols-1 gap-2.5">
          <h2 className="section-title">🏥 {lang === "bn" ? "কাছের হাসপাতাল" : "Nearby hospitals"}</h2>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {hospitals.map((h) => (
              <article key={h.id} className="card flex items-center gap-3 p-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blood-soft text-2xl">🏥</span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold leading-snug">{h.name}</div>
                  {h.area && <div className="truncate text-[13px] text-muted">{h.area}</div>}
                  <a href={telLink(h.phone)} className="text-[13.5px] font-semibold tabular-nums text-blood">
                    {fmtPhone(h.phone)}
                  </a>
                </div>
                <a href={mapsUrl(h)} target="_blank" rel="noreferrer" className="btn btn-outline h-11 w-11 p-0 text-blood" aria-label={t("map")} title={t("map")}>
                  <IconMap size={19} />
                </a>
                <a href={telLink(h.phone)} className="btn btn-primary h-11 w-11 p-0" aria-label={t("call")}>
                  <IconPhone size={19} />
                </a>
                {h.whatsapp && <WhatsAppLink phone={h.phone} size="sm" />}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Government numbers */}
      <section className="grid grid-cols-1 gap-2.5">
        <h2 className="section-title">{t("national")}</h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {SITE.nationalNumbers.map((n) => (
            <a key={n.phone} href={telLink(n.phone)} className="card flex items-center gap-3 p-3 transition hover:border-blood/40 active:scale-[0.99]">
              <span className="grid h-12 min-w-12 place-items-center rounded-2xl bg-blood px-2 text-lg font-bold text-white tabular-nums">{n.phone}</span>
              <span className="flex-1 text-[14px] font-medium leading-snug">{n[lang]}</span>
              <IconPhone className="text-blood" />
            </a>
          ))}
        </div>
      </section>

      {/* Other numbers added by admins (police, other) */}
      {otherContacts.length > 0 && (
        <section className="grid grid-cols-1 gap-2.5">
          <h2 className="section-title">{t("localNumbers")}</h2>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {otherContacts.map((c) => (
              <ContactRow
                key={c.id}
                icon={CATEGORIES.find((x) => x.key === c.category)?.emoji ?? "📞"}
                name={c.name}
                sub={c.area}
                phone={c.phone}
                whatsapp={c.whatsapp}
              />
            ))}
          </div>
        </section>
      )}
      {!firebaseReady ? null : contacts === null && <Spinner label={t("loading")} />}
    </div>
  );
}

function ServiceCard({
  type,
  emoji,
  title,
  sub,
  note,
  people,
  tone,
}: {
  type: ServiceType;
  emoji: string;
  title: string;
  sub: string;
  note?: string;
  people: Person[] | null;
  tone: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const shown = open ? people : people?.slice(0, 3);
  return (
    <article className={`card flex flex-col gap-3 bg-gradient-to-b p-4 ${tone}`}>
      <div className="flex gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-3xl shadow-sm">{emoji}</span>
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-[13.5px] leading-relaxed text-muted">{sub}</p>
        </div>
      </div>
      {note && <p className="rounded-xl bg-white/80 px-3 py-2 text-[13px] font-medium">{note}</p>}
      <Link href={`/services/new?type=${type}`} className="btn btn-primary py-3">
        {t("askService")}
      </Link>
      <div>
        <div className="mb-1.5 text-sm font-semibold text-muted">
          {t("ourPeople")} {people ? `(${people.length})` : ""}
        </div>
        {people === null ? (
          <div className="h-14 animate-pulse rounded-xl bg-white/70" />
        ) : people.length === 0 ? (
          <p className="rounded-xl bg-white/70 px-3 py-3 text-sm text-muted">{t("noPeople")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {shown!.map((p) => (
              <ContactRow key={p.key} name={p.name} sub={p.sub} phone={p.phone} whatsapp={p.whatsapp} />
            ))}
          </div>
        )}
        {people && people.length > 3 && (
          <button onClick={() => setOpen(!open)} className="mt-1.5 w-full text-center text-sm font-semibold text-blood">
            {open ? "▲" : `${t("seeAll")} ▼`}
          </button>
        )}
      </div>
    </article>
  );
}

function ServiceRequestCard({ r, onChange }: { r: ServiceRequest; onChange: (r: ServiceRequest | null) => void }) {
  const { t, lang } = useI18n();
  const { anyUid, isAdmin } = useAuth();
  const geo = useGeo();
  const mine = Boolean(anyUid && (r.createdBy === anyUid || isAdmin));
  const emoji = r.type === "oxygen" ? "🫁" : "🤲";
  return (
    <article id={r.id} className="card scroll-mt-24 p-3.5">
      <div className="flex gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blood-soft text-2xl">{emoji}</span>
        <div className="min-w-0 flex-1">
          <div className="font-bold">{t(r.type === "oxygen" ? "oxygenTitle" : "graveTitle")}</div>
          {r.name && <div className="text-[14px]">{r.name}</div>}
          <div className="text-[13px] text-muted">
            📍 {r.place}
            {geo?.upazila(r.upazila) ? `, ${geo.upazila(r.upazila)![lang]}` : ""}
          </div>
          {r.note && <div className="mt-1 text-[13px] text-ink/80">{r.note}</div>}
          {r.requesterName && (
            <div className="mt-1 text-[13px] text-muted">
              {lang === "bn" ? "যোগাযোগ:" : "Contact:"} <span className="font-semibold text-ink">{r.requesterName}</span>
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <a href={telLink(r.phone)} className="btn btn-primary flex-1 py-2">
          <IconPhone size={18} /> <span className="tabular-nums">{r.phone}</span>
        </a>
        {r.whatsapp && <WhatsAppLink phone={r.phone} />}
        {r.location && (
          <a href={directionsUrl(r.location)} target="_blank" rel="noreferrer" className="btn btn-outline px-3 py-2 text-blood" aria-label={t("map")} title={t("map")}>
            <IconMap size={19} />
          </a>
        )}
      </div>
      {mine && (
        <div className="mt-2 flex gap-2 border-t border-line pt-2">
          <button
            onClick={async () => {
              await setServiceStatus(r.id, "done");
              onChange({ ...r, status: "done" });
            }}
            className="btn btn-ok flex-1 py-1.5 text-sm"
          >
            <IconCheck size={16} /> {t("markServiceDone")}
          </button>
          <button
            onClick={async () => {
              if (!confirm(t("confirmDelete"))) return;
              await deleteServiceRequest(r.id);
              onChange(null);
            }}
            className="btn btn-outline py-1.5 text-sm text-blood"
            aria-label={t("delete")}
          >
            <IconTrash size={16} />
          </button>
        </div>
      )}
    </article>
  );
}
