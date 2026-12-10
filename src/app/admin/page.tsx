"use client";

import Link from "next/link";
import { DatePicker } from "@/components/DatePicker";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";
import {
  setMaintenance,
  findDonorByPhone,
  setShowTopDonors,
  listVolunteers,
  listRequests,
  listServiceRequests,
  deleteRequest,
  deleteServiceRequest,
  setRequestStatus,
  setServiceStatus,
  isExpired,
  isServiceStale,
  type BloodRequest,
  type ServiceRequest,
  listPendingResets,
  resetApi,
  type PasswordReset,
  getSettings,
  saveOxygenVillages,
  type Village,
  addContact,
  adminAddDonor,
  deleteContact,
  deleteDonor,
  listAdmins,
  listContacts,
  makeAdmin,
  normalizePhone,
  PERSON_CATEGORIES,
  setServiceAllAreas,
  type ServiceAreas,
  type ServiceType,
  registeredByPhone,
  recordDonation,
  removeAdmin,
  searchDonors,
  todayISO,
  updateContact,
  updateDonor,
  type AdminEntry,
  type ContactCategory,
  type Donor,
  type EmergencyContact,
} from "@/lib/data";
import { CATEGORIES } from "@/lib/contacts";
import { useGeo } from "@/lib/geo";
import { ContactRow } from "@/components/ContactRow";
import { num, useI18n } from "@/lib/i18n";
import { DonorCard } from "@/components/DonorCard";
import { DonorForm } from "@/components/DonorForm";
import { LocationPicker, type Loc } from "@/components/LocationPicker";
import { LoginPanel } from "@/components/LoginPanel";
import { BloodGroupPicker, Empty, Field, Notice, Sheet, Spinner, WhatsAppCheckbox } from "@/components/ui";
import { IconCalendar, IconEdit, IconPlus, IconSearch, IconShield, IconTrash } from "@/components/Icons";

type Tab = "donors" | "requests" | "contacts" | "oxygen" | "reset" | "admins";

export default function AdminPage() {
  const { t, lang } = useI18n();
  const { ready, user, isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>("donors");
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("tab");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- open the tab named in the link (from a notification)
    if (q === "reset" || q === "donors" || q === "requests" || q === "contacts" || q === "oxygen" || q === "admins") setTab(q);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    listPendingResets()
      .then((l) => setPending(l.length))
      .catch(() => {});
  }, [isAdmin]);

  if (!ready) return <Spinner />;
  if (!user) return <LoginPanel />;
  if (!isAdmin) return <div className="mx-auto max-w-md"><Notice tone="error">{t("notAdmin")}</Notice></div>;

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <IconShield className="text-blood" /> {t("adminPanel")}
      </h1>
      {/* Tabs: 3 per row on phones (2 rows), all 6 in one row on bigger screens */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-line/60 p-1 sm:grid-cols-6">
        {(
          [
            ["donors", "👥", t("navDonors")],
            ["requests", "🩸", t("navRequests")],
            ["contacts", "📞", t("contacts")],
            ["oxygen", "⚙️", lang === "bn" ? "সেটিং" : "Settings"],
            ["reset", "🔑", t("password")],
            ["admins", "🛡️", t("admins")],
          ] as const
        ).map(([k, icon, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[13px] font-semibold transition ${
              tab === k ? "bg-white text-blood shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            <span className="text-base leading-none">{icon}</span>
            <span className="truncate">{label}</span>
            {k === "reset" && pending > 0 && (
              <span className="absolute right-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-blood px-1 text-[11px] font-bold text-white">
                {pending}
              </span>
            )}
          </button>
        ))}
      </div>
      {tab === "donors" && <DonorsAdmin />}
      {tab === "requests" && <RequestsAdmin />}
      {tab === "contacts" && <ContactsAdmin />}
      {tab === "oxygen" && <OxygenAreaAdmin />}
      {tab === "reset" && <ResetAdmin onCount={setPending} />}
      {tab === "admins" && <AdminsAdmin />}
    </div>
  );
}

// ------------------------------------------------------------------ donors

function DonorsAdmin() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [group, setGroup] = useState("");
  const [loc, setLoc] = useState<Loc>({ district: 0, upazila: 0, union: 0 });
  const [phoneQ, setPhoneQ] = useState("");
  const [list, setList] = useState<Donor[] | null>(null);
  const [reload, setReload] = useState(0);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Donor | null>(null);
  const [donating, setDonating] = useState<Donor | null>(null);
  const [date, setDate] = useState("");
  const [msg, setMsg] = useState("");

  const phone = normalizePhone(phoneQ);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show spinner while reloading
    setList(null);
    searchDonors(
      phone
        ? { phone }
        : { bloodGroup: group || undefined, district: loc.district || undefined, upazila: loc.upazila || undefined, union: loc.union || undefined },
      500,
    )
      .then((d) => alive && setList(d))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [group, loc, phone, reload]);

  const dupPhones = useMemo(() => {
    const c = new Map<string, number>();
    list?.forEach((d) => c.set(d.phone, (c.get(d.phone) || 0) + 1));
    return new Set([...c].filter(([, n]) => n > 1).map(([p]) => p));
  }, [list]);

  const done = (m: string) => {
    setMsg(m);
    setReload((r) => r + 1);
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-[1fr_auto] gap-2.5">
        <button onClick={() => setAdding(true)} className="btn btn-primary py-3">
          <IconPlus size={20} /> {t("addDonor")}
        </button>
        <Link href="/card?new=1" className="btn btn-outline py-3">
          🎉 {lang === "bn" ? "কার্ড বানান" : "Make card"}
        </Link>
      </div>
      {msg && <Notice tone="ok">{msg}</Notice>}

      <section className="card grid gap-3 p-4">
        <BloodGroupPicker value={group} onChange={setGroup} allowAll />
        <LocationPicker mode="filter" value={loc} onChange={setLoc} />
        <div className="relative">
          <IconSearch size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-10" placeholder={t("phoneSearch")} inputMode="tel" value={phoneQ} onChange={(e) => setPhoneQ(e.target.value)} />
        </div>
      </section>

      {list === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty>{t("noDonors")}</Empty>
      ) : (
        <>
          <p className="px-1 text-sm text-muted">
            <b className="text-ink">{num(list.length, lang)}</b> {t("results")}
          </p>
          {list.map((d) => (
            <div key={d.id} className="grid grid-cols-1 gap-1">
              {dupPhones.has(d.phone) && <Notice tone="error">⚠ {t("duplicatePhone")}</Notice>}
              <DonorCard
                donor={d}
                actions={
                  <>
                    <span className="w-full text-xs text-muted">{d.uid ? "👤 App account" : `📝 ${t("noAccountDonor")}`}</span>
                    <button
                      onClick={() => {
                        setDate(todayISO());
                        setDonating(d);
                      }}
                      className="btn btn-soft flex-1 py-1.5 text-sm"
                    >
                      <IconCalendar size={16} /> {lang === "bn" ? "রক্ত দিয়েছে" : "Donated"}
                    </button>
                    <button onClick={() => setEditing(d)} className="btn btn-outline py-1.5 text-sm">
                      <IconEdit size={16} /> {t("edit")}
                    </button>
                    <Link href={`/card?donor=${d.id}`} className="btn btn-outline py-1.5 text-sm" aria-label={lang === "bn" ? "ধন্যবাদ কার্ড" : "Thank-you card"}>
                      🎉
                    </Link>
                    <button
                      onClick={async () => {
                        if (!confirm(`${d.name}: ${t("confirmDelete")}`)) return;
                        await deleteDonor(d.id);
                        done("✓");
                      }}
                      className="btn btn-outline py-1.5 text-sm text-blood"
                      aria-label={t("delete")}
                    >
                      <IconTrash size={16} />
                    </button>
                  </>
                }
              />
            </div>
          ))}
        </>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title={t("addDonor")}>
        <DonorForm
          adminMode
          submitLabel={t("save")}
          onSubmit={async (input) => {
            const dup = await findDonorByPhone(input.phone);
            if (dup) {
              alert(lang === "bn" ? `এই নাম্বারে আগেই রক্তদাতা আছে: ${dup.name}` : `This number is already registered: ${dup.name}`);
              return;
            }
            await adminAddDonor(user!.uid, input);
            setAdding(false);
            done(`${input.name}: ${t("saved")}`);
          }}
        />
      </Sheet>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={t("editDonor")}>
        {editing && (
          <DonorForm
            key={editing.id}
            initial={editing}
            adminMode
            submitLabel={t("save")}
            onSubmit={async (input) => {
              await updateDonor(editing.id, input);
              setEditing(null);
              done(`${input.name}: ${t("saved")}`);
            }}
          />
        )}
      </Sheet>

      <Sheet open={!!donating} onClose={() => setDonating(null)} title={donating?.name ?? ""}>
        <div className="grid grid-cols-1 gap-3">
          <div>
            <span className="label">{t("lastDonated")}</span>
            <DatePicker value={date} onChange={setDate} max={todayISO()} quick={["today", "yesterday"]} />
          </div>
          <button
            className="btn btn-primary py-3"
            disabled={!date}
            onClick={async () => {
              if (!donating) return;
              await recordDonation(donating, date);
              setDonating(null);
              done(`${donating.name}: ${t("saved")}`);
            }}
          >
            {t("save")}
          </button>
        </div>
      </Sheet>
    </div>
  );
}

// ------------------------------------------------------------------ contacts

const emptyContact: Omit<EmergencyContact, "id"> = { category: "ambulance", name: "", phone: "", area: "", mapUrl: "", whatsapp: false };

/** People who ticked "I can help with oxygen / grave digging" — visible to admins only */
function VolunteersAdmin() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [vols, setVols] = useState<{ oxygen: Donor[]; grave: Donor[] } | null>(null);
  const [type, setType] = useState<"oxygen" | "grave">("oxygen");
  const [shown, setShown] = useState(4); // a few first, more on request
  useEffect(() => {
    Promise.all([listVolunteers("oxygen"), listVolunteers("grave")])
      .then(([oxygen, grave]) => setVols({ oxygen, grave }))
      .catch(() => setVols({ oxygen: [], grave: [] }));
  }, []);
  const list = vols?.[type] ?? [];
  return (
    <section className="card grid grid-cols-1 gap-3 p-4">
      <div>
        <h3 className="text-[16px] font-bold">🙋 {bn ? "আগ্রহী স্বেচ্ছাসেবক" : "Interested volunteers"}</h3>
        <p className="text-[13px] text-muted">
          {bn
            ? "নাম লেখানোর সময় যারা সাহায্য করতে আগ্রহ দেখিয়েছেন। এই তালিকা শুধু অ্যাডমিনরা দেখতে পান। দরকার হলে এদের ফোন করুন।"
            : "People who offered help when registering. Only admins see this list. Call them when needed."}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-line/60 p-1">
        {(
          [
            ["oxygen", "🫁 " + (bn ? "অক্সিজেন" : "Oxygen")],
            ["grave", "🤲 " + (bn ? "কবর খোঁড়া" : "Grave digging")],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => {
              setType(k);
              setShown(4);
            }}
            className={`rounded-xl py-2 text-sm font-semibold ${type === k ? "bg-white text-blood shadow-sm" : "text-muted"}`}
          >
            {label} {vols ? `(${vols[k].length})` : ""}
          </button>
        ))}
      </div>
      {vols === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <p className="rounded-xl bg-paper px-3 py-3 text-sm text-muted">{bn ? "এখনো কেউ আগ্রহ দেখাননি" : "No one yet"}</p>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {list.slice(0, shown).map((d) => (
            <ContactRow
              key={d.id}
              name={d.name}
              phone={d.phone}
              whatsapp={d.whatsapp}
              sub={[d.bloodGroup, d.village].filter(Boolean).join(" · ")}
            />
          ))}
          {list.length > shown && (
            <button onClick={() => setShown((n) => n + 10)} className="btn btn-outline py-2.5 text-sm">
              {bn ? `আরও দেখুন (${num(list.length - shown, "bn")} জন বাকি)` : `Show more (${list.length - shown} left)`} ▼
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function ContactsAdmin() {
  const { t, lang } = useI18n();
  // Which listed people have their own app account (matched by phone) — only they can get alerts
  const [linked, setLinked] = useState<Record<string, boolean> | null>(null);
  const [list, setList] = useState<EmergencyContact[] | null>(null);
  const [form, setForm] = useState<(Omit<EmergencyContact, "id"> & { id?: string }) | null>(null);
  const [err, setErr] = useState("");
  const [regName, setRegName] = useState<string | null>(null);
  const geo = useGeo();

  // Same number = same person: if it belongs to a registered account, use that name (locked),
  // and fill in the address and WhatsApp from the account. Works in any order of typing.
  const formPhone = form ? normalizePhone(form.phone) : null;
  const formIsPerson = form ? PERSON_CATEGORIES.includes(form.category) : false;
  useEffect(() => {
    if (!formPhone || !formIsPerson) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- number cleared or not a team person
      setRegName(null);
      return;
    }
    let off = false;
    const id = setTimeout(async () => {
      const d = await findDonorByPhone(formPhone).catch(() => null);
      if (off) return;
      if (!d?.uid) return setRegName(null);
      const where = [d.village, geo?.union(d.union)?.bn, geo?.upazila(d.upazila)?.bn].filter(Boolean).join(", ");
      setRegName(d.name);
      setForm((f) => (f ? { ...f, name: d.name, area: f.area.trim() ? f.area : where, whatsapp: f.whatsapp || Boolean(d.whatsapp) } : f));
    }, 350);
    return () => {
      off = true;
      clearTimeout(id);
    };
  }, [formPhone, formIsPerson, geo]);

  const load = () =>
    listContacts()
      .then(async (l) => {
        setList(l);
        const people = l.filter((c) => PERSON_CATEGORIES.includes(c.category));
        const reg = await registeredByPhone(people.map((c) => c.phone)).catch(() => ({}) as Record<string, Donor>);
        const map: Record<string, boolean> = {};
        people.forEach((c) => (map[c.phone] = Boolean(reg[normalizePhone(c.phone) ?? ""])));
        setLinked(map);
      })
      .catch(() => setList([]));
  useEffect(() => {
    load();
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setErr("");
    const raw = form.phone.replace(/[^\d+]/g, "");
    const isPerson = PERSON_CATEGORIES.includes(form.category);
    // Team people must have a real mobile number (so alerts can reach them)
    const phone = isPerson ? normalizePhone(raw) : normalizePhone(raw) ?? raw;
    if (!form.name.trim() || !phone || phone.length < 3) return setErr(t("required"));
    // Same number already registered? Use that registered name, never two names for one number
    const reg = isPerson ? await findDonorByPhone(phone).catch(() => null) : null;
    const data = {
      category: form.category,
      name: reg?.uid ? reg.name : form.name.trim(),
      phone,
      area: form.area.trim(),
      mapUrl: form.mapUrl.trim(),
      whatsapp: Boolean(form.whatsapp),
    };
    try {
      if (form.id) await updateContact(form.id, data);
      else await addContact(data);
      setForm(null);
      load();
    } catch {
      setErr(t("somethingWrong"));
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <button onClick={() => setForm({ ...emptyContact })} className="btn btn-primary py-3">
        <IconPlus size={20} /> {t("addContact")}
      </button>
      {list === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty>{t("noContacts")}</Empty>
      ) : (
        list.map((c) => (
          <div key={c.id} className="card flex items-center gap-3 p-3">
            <span className="text-2xl">{CATEGORIES.find((x) => x.key === c.category)?.emoji}</span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">{c.name}</div>
              <div className="text-sm text-muted">
                {c.phone} {c.area && `· ${c.area}`}
              </div>
              {["blood", "oxygen", "grave"].includes(c.category) && linked && (
                <div className={`mt-0.5 text-[12px] font-semibold ${linked[c.phone] ? "text-ok" : "text-wait"}`}>
                  {linked[c.phone]
                    ? lang === "bn" ? "✓ অ্যাপে আছেন, খবর পাবেন (নোটিফিকেশন চালু থাকলে)" : "✓ In the app, gets alerts (if turned on)"
                    : lang === "bn" ? "অ্যাপে নাম লেখাননি, খবর পাবেন না" : "Not registered in the app, gets no alerts"}
                </div>
              )}
            </div>
            <button onClick={() => setForm(c)} className="btn btn-outline h-10 w-10 p-0" aria-label={t("edit")}>
              <IconEdit size={17} />
            </button>
            <button
              onClick={async () => {
                if (!confirm(t("confirmDelete"))) return;
                await deleteContact(c.id);
                load();
              }}
              className="btn btn-outline h-10 w-10 p-0 text-blood"
              aria-label={t("delete")}
            >
              <IconTrash size={17} />
            </button>
          </div>
        ))
      )}

      <VolunteersAdmin />

      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.id ? t("edit") : t("addContact")}>
        {form && (
          <form onSubmit={save} className="grid grid-cols-1 gap-3">
            <div>
              <span className="label">{t("category")}</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    type="button"
                    key={c.key}
                    onClick={() => setForm({ ...form, category: c.key as ContactCategory })}
                    className={`chip ${form.category === c.key ? "chip-on" : ""}`}
                  >
                    {c.emoji} {t(c.label)}
                  </button>
                ))}
              </div>
            </div>
            <Field label={t("phone")}>
              <input
                className="input"
                inputMode="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label={t("name")}>
              <input
                className="input"
                value={form.name}
                readOnly={!!regName}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                maxLength={100}
              />
            </Field>
            {regName && (
              <Notice tone="ok">
                {lang === "bn"
                  ? `এই নাম্বারে "${regName}" অ্যাপে নিবন্ধন করেছেন। তাই নাম বদলানো যাবে না, এই নামটাই সব জায়গায় দেখাবে। ঠিকানা আর WhatsApp তার অ্যাকাউন্ট থেকে বসানো হয়েছে।`
                  : `"${regName}" is registered with this number, so the name is locked and used everywhere. Address and WhatsApp come from the account.`}
              </Notice>
            )}
            <WhatsAppCheckbox checked={Boolean(form.whatsapp)} onChange={(v) => setForm({ ...form, whatsapp: v })} />
            <Field label={t("area")}>
              <input className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} maxLength={100} />
            </Field>
            <Field label={t("mapLink")}>
              <input className="input" value={form.mapUrl} onChange={(e) => setForm({ ...form, mapUrl: e.target.value })} placeholder="https://maps.app.goo.gl/..." />
            </Field>
            {err && <Notice tone="error">{err}</Notice>}
            <button className="btn btn-primary py-3">{t("save")}</button>
          </form>
        )}
      </Sheet>
    </div>
  );
}

// ------------------------------------------------------------------ admins

function AdminsAdmin() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [list, setList] = useState<AdminEntry[] | null>(null);
  const [phoneQ, setPhoneQ] = useState("");
  const [found, setFound] = useState<Donor[] | null>(null);

  const load = () =>
    listAdmins()
      .then(setList)
      .catch(() => setList([]));
  useEffect(() => {
    load();
  }, []);

  async function find(e: FormEvent) {
    e.preventDefault();
    const p = normalizePhone(phoneQ);
    if (!p) return setFound([]);
    setFound((await searchDonors({ phone: p })).filter((d) => d.uid));
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      {list === null ? (
        <Spinner />
      ) : (
        list.map((a) => (
          <div key={a.id} className="card flex items-center gap-3 p-3">
            <IconShield className="text-blood" />
            <div className="flex-1">
              <div className="font-bold">{a.name}</div>
              <div className="text-sm text-muted">{a.phone}</div>
            </div>
            <button
              onClick={async () => {
                if (!confirm(`${a.name}: ${t("removeAdmin")}?`)) return;
                await removeAdmin(a.id);
                load();
              }}
              className="btn btn-outline py-1.5 text-sm text-blood"
            >
              {t("removeAdmin")}
            </button>
          </div>
        ))
      )}

      <form onSubmit={find} className="card grid gap-3 p-4">
        <div className="font-bold">{t("addAdmin")}</div>
        <p className="text-sm text-muted">{t("adminHint")}</p>
        <div className="flex gap-2">
          <input className="input" inputMode="tel" placeholder="01XXXXXXXXX" value={phoneQ} onChange={(e) => setPhoneQ(e.target.value)} />
          <button className="btn btn-primary">
            <IconSearch size={18} />
          </button>
        </div>
        {found?.length === 0 && <Notice>{t("noDonors")}</Notice>}
        {found?.map((d) => (
          <div key={d.id} className="flex items-center gap-3 rounded-xl bg-paper p-3">
            <div className="flex-1">
              <div className="font-bold">{d.name}</div>
              <div className="text-sm text-muted">{d.phone}</div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await makeAdmin(d.uid!, d.name, d.phone, user!.uid);
                setFound(null);
                setPhoneQ("");
                load();
              }}
              className="btn btn-primary py-1.5 text-sm"
            >
              {t("addAdmin")}
            </button>
          </div>
        ))}
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ oxygen area

function MaintenanceSwitch() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    getSettings().then((s) => setOn(s.maintenance));
  }, []);
  if (on === null) return null;
  return (
    <label className={`card flex cursor-pointer items-center gap-3 p-4 ${on ? "border-wait/40 bg-wait-soft" : ""}`}>
      <span className="text-2xl">🛠️</span>
      <span className="flex-1">
        <span className="block font-bold">{bn ? "রক্ষণাবেক্ষণ মোড" : "Maintenance mode"}</span>
        <span className="block text-[13px] text-muted">
          {bn
            ? "চালু করলে অ্যাডমিন ছাড়া সবাই \"রক্ষণাবেক্ষণের কাজ চলছে\" লেখা দেখবে। কাজ শেষে অবশ্যই বন্ধ করবেন।"
            : "When on, everyone except admins sees a \"maintenance\" page. Turn it off when done."}
        </span>
      </span>
      <input
        type="checkbox"
        checked={on}
        onChange={async (e) => {
          const v = e.target.checked;
          if (v && !confirm(bn ? "রক্ষণাবেক্ষণ মোড চালু করবেন? সাধারণ মানুষ অ্যাপ ব্যবহার করতে পারবে না।" : "Turn on maintenance mode? People will not be able to use the app.")) return;
          setOn(v);
          await setMaintenance(v);
        }}
        className="peer sr-only"
      />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-wait after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  );
}

function TopDonorsSwitch() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    getSettings().then((s) => setOn(s.showTopDonors));
  }, []);
  if (on === null) return null;
  return (
    <label className="card flex cursor-pointer items-center gap-3 p-4">
      <span className="text-2xl">🏆</span>
      <span className="flex-1">
        <span className="block font-bold">{bn ? "হোম পাতায় \"সেরা রক্তদাতা\" দেখান" : "Show \"Top donors\" on the home page"}</span>
        <span className="block text-[13px] text-muted">
          {bn ? "চালু করলে সবচেয়ে বেশিবার রক্ত দেওয়া ৫ জনের নাম দেখাবে।" : "Shows the 5 people who gave blood most often."}
        </span>
      </span>
      <input
        type="checkbox"
        checked={on}
        onChange={async (e) => {
          const v = e.target.checked;
          setOn(v);
          await setShowTopDonors(v);
        }}
        className="peer sr-only"
      />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-ok after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  );
}

/** Oxygen / grave: only our listed area, or every area */
function ServiceAreaSwitches({ onOxygen }: { onOxygen: (all: boolean) => void }) {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [all, setAll] = useState<ServiceAreas | null>(null);
  useEffect(() => {
    getSettings().then((s) => {
      setAll(s.allAreas);
      onOxygen(s.allAreas.oxygen);
    });
  }, [onOxygen]);
  if (!all) return null;
  const rows: { key: ServiceType; emoji: string; bn: string; en: string; offBn: string; offEn: string }[] = [
    { key: "oxygen", emoji: "🫁", bn: "অক্সিজেন: সব এলাকায়", en: "Oxygen: every area", offBn: "বন্ধ থাকলে শুধু নিচের গ্রামগুলোতে", offEn: "When off, only the villages below" },
    { key: "grave", emoji: "🤲", bn: "কবর খোঁড়া: সব এলাকায়", en: "Grave digging: every area", offBn: "বন্ধ থাকলে শুধু সাতক্ষীরা ও খুলনায়", offEn: "When off, only Satkhira and Khulna" },
  ];
  return (
    <div className="card grid gap-1 p-2">
      {rows.map((r) => (
        <label key={r.key} className="flex cursor-pointer items-center gap-3 rounded-xl p-2">
          <span className="text-2xl">{r.emoji}</span>
          <span className="flex-1">
            <span className="block font-bold">{bn ? r.bn : r.en}</span>
            <span className="block text-[13px] text-muted">
              {all[r.key] ? (bn ? "চালু: যেকোনো জেলা/উপজেলা থেকে চাওয়া যাবে" : "On: anyone from any district can ask") : bn ? r.offBn : r.offEn}
            </span>
          </span>
          <input
            type="checkbox"
            checked={all[r.key]}
            onChange={async (e) => {
              const v = e.target.checked;
              setAll({ ...all, [r.key]: v });
              if (r.key === "oxygen") onOxygen(v);
              await setServiceAllAreas(r.key, v);
            }}
            className="peer sr-only"
          />
          <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-ok after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>
      ))}
    </div>
  );
}

function OxygenAreaAdmin() {
  const { t, lang } = useI18n();
  const bn = lang === "bn";
  const [list, setList] = useState<Village[] | null>(null);
  const [vbn, setVbn] = useState("");
  const [ven, setVen] = useState("");
  const [msg, setMsg] = useState("");
  const [oxAll, setOxAll] = useState(false);

  useEffect(() => {
    getSettings().then((s) => setList(s.oxygenVillages));
  }, []);

  async function save(next: Village[]) {
    setList(next);
    await saveOxygenVillages(next);
    setMsg(t("saved"));
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <MaintenanceSwitch />
      <TopDonorsSwitch />
      <ServiceAreaSwitches onOxygen={setOxAll} />
      {!oxAll && (
        <>
        <Notice>
          🫁 {bn ? "অক্সিজেন শুধু এই গ্রামগুলোতে দেওয়া হবে। নতুন গ্রাম যোগ করলে সেখানকার মানুষও অক্সিজেন চাইতে পারবে।" : "Oxygen is given only in these villages. Add a village to let people there ask for oxygen."}
        </Notice>
        {msg && <Notice tone="ok">{msg}</Notice>}
        {list === null ? (
          <Spinner />
        ) : (
          list.map((v, i) => (
            <div key={v.en + i} className="card flex items-center gap-3 p-3">
              <span className="text-xl">📍</span>
              <div className="flex-1">
                <div className="font-bold">{v.bn}</div>
                <div className="text-sm text-muted">{v.en}</div>
              </div>
              <button
                onClick={() => {
                  if (list.length <= 1) return alert(bn ? "কমপক্ষে একটি গ্রাম রাখতে হবে" : "Keep at least one village");
                  if (confirm(`${v.bn}: ${t("confirmDelete")}`)) save(list.filter((_, j) => j !== i));
                }}
                className="btn btn-outline h-10 w-10 p-0 text-blood"
                aria-label={t("delete")}
              >
                <IconTrash size={17} />
              </button>
            </div>
          ))
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!vbn.trim() || !list) return;
            save([...list, { bn: vbn.trim(), en: ven.trim() || vbn.trim() }]);
            setVbn("");
            setVen("");
          }}
          className="card grid grid-cols-1 gap-3 p-4"
        >
          <div className="font-bold">{bn ? "নতুন গ্রাম যোগ করুন" : "Add a village"}</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={bn ? "গ্রামের নাম (বাংলা)" : "Village name (Bangla)"}>
              <input className="input" value={vbn} onChange={(e) => setVbn(e.target.value)} placeholder="যেমন: বাঁকা" />
            </Field>
            <Field label={bn ? "গ্রামের নাম (English)" : "Village name (English)"}>
              <input className="input" value={ven} onChange={(e) => setVen(e.target.value)} placeholder="e.g. Banka" />
            </Field>
          </div>
          <button className="btn btn-primary py-3" disabled={!vbn.trim()}>
            <IconPlus size={18} /> {bn ? "যোগ করুন" : "Add"}
          </button>
        </form>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ forgot password requests

function ResetAdmin({ onCount }: { onCount: (n: number) => void }) {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const { user } = useAuth();
  const [list, setList] = useState<PasswordReset[] | null>(null);
  const [donorNames, setDonorNames] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const load = () =>
    listPendingResets()
      .then(async (l) => {
        setList(l);
        onCount(l.length);
        const names: Record<string, string> = {};
        for (const r of l) {
          const d = await searchDonors({ phone: r.phone }, 1).catch(() => []);
          if (d[0]) names[r.phone] = d[0].name;
        }
        setDonorNames(names);
      })
      .catch(() => setList([]));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once
  }, []);

  async function decide(r: PasswordReset, action: "approve" | "reject") {
    if (action === "reject" && !confirm(bn ? "অনুরোধটি বাতিল করবেন?" : "Reject this request?")) return;
    setBusy(r.id);
    setMsg(null);
    try {
      const res = await resetApi(await user!.getIdToken(), { action, id: r.id });
      if (res.ok) {
        setMsg({
          tone: "ok",
          text:
            action === "approve"
              ? bn ? `${r.phone}: অনুমোদন দেওয়া হয়েছে। তিনি এখন নতুন পাসওয়ার্ড দিতে পারবেন (২৪ ঘণ্টার মধ্যে)।` : `${r.phone}: approved. They can set a new password (within 24 hours).`
              : bn ? `${r.phone}: বাতিল করা হয়েছে।` : `${r.phone}: rejected.`,
        });
        load();
      } else {
        setMsg({
          tone: "error",
          text:
            res.error === "no-account"
              ? bn ? "এই নাম্বারে কোনো অ্যাকাউন্ট নেই (হয়তো Google দিয়ে খুলেছেন)।" : "No account with this number (maybe they use Google)."
              : bn ? "সমস্যা হয়েছে। আবার চেষ্টা করুন।" : "Something went wrong. Try again.",
        });
      }
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <Notice>
        🔑{" "}
        {bn
          ? "অনুমোদনের আগে অবশ্যই ওই নাম্বারে ফোন করে নিশ্চিত হোন যে তিনিই অনুরোধ করেছেন। অনুমোদন দিলে শুধু যে ফোন থেকে অনুরোধ এসেছে সেখান থেকেই নতুন পাসওয়ার্ড দেওয়া যাবে।"
          : "Before approving, call the number and confirm it was really them. After approval, only the phone that sent the request can set the new password."}
      </Notice>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {list === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty>{bn ? "কোনো অনুরোধ নেই" : "No requests"}</Empty>
      ) : (
        list.map((r) => (
          <div key={r.id} className="card grid grid-cols-1 gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-wait-soft text-xl">🔑</span>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{donorNames[r.phone] || r.name || (bn ? "নাম দেননি" : "No name")}</div>
                <a href={`tel:${r.phone}`} className="text-[14px] font-semibold tabular-nums text-blood">
                  {r.phone}
                </a>
                <div className="text-xs text-muted">{new Date(r.createdAtMs).toLocaleString(bn ? "bn-BD" : "en-GB")}</div>
              </div>
              <a href={`tel:${r.phone}`} className="btn btn-outline h-10 px-3 text-sm">
                📞 {bn ? "ফোন করে নিশ্চিত হোন" : "Call to confirm"}
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => decide(r, "approve")} disabled={busy === r.id} className="btn btn-ok py-2.5">
                ✓ {bn ? "অনুমোদন" : "Approve"}
              </button>
              <button onClick={() => decide(r, "reject")} disabled={busy === r.id} className="btn btn-outline py-2.5 text-blood">
                ✕ {bn ? "বাতিল" : "Reject"}
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

// ------------------------------------------------------------------ all requests (blood + oxygen/grave)

type AnyReq =
  | { kind: "blood"; r: BloodRequest; state: "open" | "expired" | "done" }
  | { kind: "service"; r: ServiceRequest; state: "open" | "expired" | "done" };

function RequestsAdmin() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [items, setItems] = useState<AnyReq[] | null>(null);
  const [filter, setFilter] = useState<"all" | "open" | "expired" | "done">("all");
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([listRequests(100), listServiceRequests(60)])
      .then(([blood, svc]) => {
        const a: AnyReq[] = [
          ...blood.map((r) => ({ kind: "blood" as const, r, state: r.status === "done" ? ("done" as const) : isExpired(r) ? ("expired" as const) : ("open" as const) })),
          ...svc.map((r) => ({ kind: "service" as const, r, state: r.status === "done" ? ("done" as const) : isServiceStale(r) ? ("expired" as const) : ("open" as const) })),
        ].sort((x, y) => y.r.createdAtMs - x.r.createdAtMs);
        setItems(a);
      })
      .catch(() => setItems([]));

  useEffect(() => {
    load();
  }, []);

  const shown = items?.filter((x) => filter === "all" || x.state === filter) ?? [];
  const count = (f: typeof filter) => items?.filter((x) => f === "all" || x.state === f).length ?? 0;

  async function remove(x: AnyReq) {
    if (x.kind === "blood") await deleteRequest(x.r.id);
    else await deleteServiceRequest(x.r.id);
  }
  async function close(x: AnyReq) {
    if (x.kind === "blood") await setRequestStatus(x.r.id, "done");
    else await setServiceStatus(x.r.id, "done");
  }

  async function bulkDelete() {
    const old = items?.filter((x) => x.state !== "open") ?? [];
    if (!old.length) return;
    if (!confirm(bn ? `মেয়াদ শেষ ও পূরণ হওয়া ${old.length}টি অনুরোধ মুছে ফেলবেন?` : `Delete ${old.length} expired/finished requests?`)) return;
    setBusy(true);
    try {
      for (const x of old) await remove(x);
      await load();
    } finally {
      setBusy(false);
    }
  }

  const label = { all: bn ? "সব" : "All", open: bn ? "চলমান" : "Open", expired: bn ? "মেয়াদ শেষ" : "Expired", done: bn ? "পূরণ" : "Done" };
  const badge = {
    open: "bg-blood-soft text-blood",
    expired: "bg-line text-muted",
    done: "bg-ok-soft text-ok",
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap gap-2">
        {(["all", "open", "expired", "done"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`chip ${filter === f ? "chip-on" : ""}`}>
            {label[f]} ({count(f)})
          </button>
        ))}
      </div>
      {count("expired") + count("done") > 0 && (
        <button onClick={bulkDelete} disabled={busy} className="btn btn-outline py-2.5 text-sm text-blood">
          <IconTrash size={16} /> {bn ? "মেয়াদ শেষ ও পূরণ হওয়া সব মুছুন" : "Delete all expired & finished"}
        </button>
      )}
      {items === null ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <Empty>{bn ? "কোনো অনুরোধ নেই" : "No requests"}</Empty>
      ) : (
        shown.map((x) => (
          <div key={x.kind + x.r.id} className="card flex items-center gap-3 p-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blood-soft text-sm font-bold text-blood">
              {x.kind === "blood" ? x.r.bloodGroup : x.r.type === "oxygen" ? "🫁" : "🤲"}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">
                {x.kind === "blood" ? x.r.hospital : x.r.place}
              </div>
              <div className="truncate text-xs text-muted">
                {x.kind === "blood" ? `${x.r.needDate} · ` : ""}
                {x.r.requesterName ? `${x.r.requesterName} · ` : ""}
                {x.r.phone}
              </div>
              <span className={`mt-0.5 inline-block rounded-full px-2 py-px text-[11px] font-semibold ${badge[x.state]}`}>{label[x.state]}</span>
            </div>
            {x.state === "open" && (
              <button
                onClick={async () => {
                  await close(x);
                  load();
                }}
                className="btn btn-ok h-9 px-2.5 text-xs"
                title={bn ? "পূরণ হয়েছে" : "Mark done"}
              >
                ✓
              </button>
            )}
            <button
              onClick={async () => {
                if (!confirm(bn ? "এই অনুরোধ মুছে ফেলবেন?" : "Delete this request?")) return;
                await remove(x);
                load();
              }}
              className="btn btn-outline h-9 w-9 p-0 text-blood"
              aria-label={bn ? "মুছুন" : "Delete"}
            >
              <IconTrash size={16} />
            </button>
          </div>
        ))
      )}
    </div>
  );
}
