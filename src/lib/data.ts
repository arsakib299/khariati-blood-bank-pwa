"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCount as getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  startAfter,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type DocumentData,
} from "firebase/firestore/lite";
import { getDb } from "./firebase";
import { SITE, type BloodGroup } from "@/config/site";

// ---------------- types ----------------

export type Gender = "male" | "female";
export type ServiceType = "oxygen" | "grave";
export const SERVICE_TYPES: ServiceType[] = ["oxygen", "grave"];

export type Donor = {
  id: string;
  uid: string | null; // null = admin added, no account
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
  gender: Gender;
  district: number;
  upazila: number;
  union: number | null;
  village: string;
  lastDonation: string | null; // YYYY-MM-DD
  availableFrom: string; // YYYY-MM-DD ("0000-00-00" = any time, "9999-12-31" = paused)
  paused: boolean;
  donationCount: number;
  addedBy: string;
  helps?: ServiceType[]; // volunteer for oxygen / grave digging
  whatsapp?: boolean; // this number has WhatsApp
};

export type DonorInput = Omit<Donor, "id" | "availableFrom" | "addedBy" | "uid" | "donationCount"> & {
  donationCount?: number;
};

export type GeoPoint = { lat: number; lng: number };

export type BloodRequest = {
  id: string;
  requesterName?: string; // who is asking (contact person)
  patientName: string;
  reason: string;
  bloodGroup: BloodGroup;
  bags: number;
  hospital: string;
  district: number;
  needDate: string;
  phone: string;
  note: string;
  status: "open" | "done";
  createdBy: string;
  createdAtMs: number;
  notifiedCount?: number;
  notifiedAtMs?: number; // when alerts were last sent
  resendCount?: number; // how many times alerts were sent again
  location?: GeoPoint | null; // hospital on the map (optional)
  bagsFilled?: number; // how many bags already found
  whatsapp?: boolean; // contact number has WhatsApp
};

export type ContactCategory = "blood" | "ambulance" | "hospital" | "oxygen" | "grave" | "fire" | "police" | "other";

export type ServiceRequest = {
  id: string;
  requesterName?: string; // who is asking (contact person)
  type: ServiceType;
  name: string; // patient / deceased
  place: string; // village / house address
  upazila: number;
  phone: string;
  note: string;
  status: "open" | "done";
  createdBy: string;
  createdAtMs: number;
  notifiedCount?: number;
  location?: GeoPoint | null; // exact house on the map
  whatsapp?: boolean; // contact number has WhatsApp
};
export type EmergencyContact = {
  id: string;
  category: ContactCategory;
  name: string;
  phone: string;
  area: string;
  mapUrl: string;
  whatsapp?: boolean;
  order?: number; // display order (smaller first)
};

export type AdminEntry = { id: string; name: string; phone: string };

// ---------------- helpers ----------------

export function todayISO() {
  const d = new Date();
  return toISO(d);
}

export function toISO(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return toISO(new Date(y, m - 1, d + days));
}

export function daysBetween(fromIso: string, toIso: string) {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function computeAvailableFrom(lastDonation: string | null, gender: Gender, paused: boolean) {
  if (paused) return "9999-12-31";
  if (!lastDonation) return "0000-00-00";
  return addDays(lastDonation, SITE.gapDays[gender]);
}

export function isAvailable(d: Pick<Donor, "availableFrom">, today = todayISO()) {
  return d.availableFrom <= today;
}

/** Normalises to 01XXXXXXXXX or returns null */
export function normalizePhone(input: string): string | null {
  let s = input.replace(/[^\d০-৯]/g, "").replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c)));
  if (s.startsWith("880")) s = s.slice(2);
  else if (s.startsWith("88")) s = s.slice(2);
  if (/^1[3-9]\d{8}$/.test(s)) s = "0" + s;
  return /^01[3-9]\d{8}$/.test(s) ? s : null;
}

export function telLink(phone: string) {
  return `tel:${phone}`;
}

export function waLink(phone: string, text?: string) {
  const n = phone.startsWith("0") ? "88" + phone : phone;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

// ---------------- donors ----------------

const donorsCol = () => collection(getDb(), "donors");

function toDonor(id: string, x: Record<string, unknown>): Donor {
  return { id, ...(x as Omit<Donor, "id">) };
}

export type DonorFilter = {
  bloodGroup?: string;
  district?: number;
  upazila?: number;
  union?: number;
  phone?: string;
};

export async function searchDonors(f: DonorFilter, max = 300): Promise<Donor[]> {
  const c: QueryConstraint[] = [];
  if (f.phone) c.push(where("phone", "==", f.phone));
  if (f.bloodGroup) c.push(where("bloodGroup", "==", f.bloodGroup));
  if (f.union) c.push(where("union", "==", f.union));
  else if (f.upazila) c.push(where("upazila", "==", f.upazila));
  else if (f.district) c.push(where("district", "==", f.district));
  c.push(limit(max));
  const snap = await getDocs(query(donorsCol(), ...c));
  const today = todayISO();
  return snap.docs
    .map((d) => toDonor(d.id, d.data()))
    .sort((a, b) => {
      const aa = isAvailable(a, today) ? 0 : 1;
      const bb = isAvailable(b, today) ? 0 : 1;
      if (aa !== bb) return aa - bb;
      // home area first, then fewer days to wait
      const ah = a.upazila === SITE.home.upazila ? 0 : 1;
      const bh = b.upazila === SITE.home.upazila ? 0 : 1;
      if (ah !== bh) return ah - bh;
      return a.availableFrom.localeCompare(b.availableFrom) || a.name.localeCompare(b.name);
    });
}

// ---- paged donor search (reads few documents → stays inside the free daily limit) ----

export type DonorQuery = {
  bloodGroup?: string;
  district?: number;
  upazila?: number;
  union?: number;
  onlyAvailable?: boolean;
};
export type Cursor = QueryDocumentSnapshot<DocumentData> | null;

function donorConstraints(q: DonorQuery): QueryConstraint[] {
  const c: QueryConstraint[] = [];
  if (q.bloodGroup) c.push(where("bloodGroup", "==", q.bloodGroup));
  if (q.union) c.push(where("union", "==", q.union));
  else if (q.upazila) c.push(where("upazila", "==", q.upazila));
  else if (q.district) c.push(where("district", "==", q.district));
  if (q.onlyAvailable) c.push(where("availableFrom", "<=", todayISO()));
  return c;
}

/** One page of donors; those who can give now come first (ordered by "available from" date). */
export async function fetchDonorPage(q: DonorQuery, after: Cursor, size = 30) {
  const c = [...donorConstraints(q), orderBy("availableFrom", "asc")];
  if (after) c.push(startAfter(after));
  c.push(limit(size));
  const snap = await getDocs(query(donorsCol(), ...c));
  return {
    donors: snap.docs.map((d) => toDonor(d.id, d.data())),
    cursor: snap.docs.length ? snap.docs[snap.docs.length - 1] : after,
    done: snap.docs.length < size,
  };
}

/** How many donors match (cheap: counting costs ~1 read per 1000 donors) */
export async function countDonors(q: DonorQuery) {
  const [all, avail] = await Promise.all([
    getCountFromServer(query(donorsCol(), ...donorConstraints({ ...q, onlyAvailable: false }))),
    getCountFromServer(query(donorsCol(), ...donorConstraints({ ...q, onlyAvailable: true }))),
  ]);
  return { total: all.data().count, available: avail.data().count };
}

export async function getDonor(id: string): Promise<Donor | null> {
  const s = await getDoc(doc(getDb(), "donors", id));
  return s.exists() ? toDonor(s.id, s.data()) : null;
}

function donorPayload(input: DonorInput) {
  return {
    name: input.name.trim(),
    phone: input.phone,
    bloodGroup: input.bloodGroup,
    gender: input.gender,
    district: input.district,
    upazila: input.upazila,
    union: input.union ?? null,
    village: input.village.trim(),
    lastDonation: input.lastDonation || null,
    paused: input.paused,
    helps: (input.helps ?? []).filter((h) => SERVICE_TYPES.includes(h)),
    whatsapp: Boolean(input.whatsapp),
    availableFrom: computeAvailableFrom(input.lastDonation || null, input.gender, input.paused),
    updatedAt: serverTimestamp(),
  };
}

/** Self registration: doc id = uid */
export async function saveOwnDonor(uid: string, input: DonorInput, existing: Donor | null) {
  const ref = doc(getDb(), "donors", uid);
  const count = typeof input.donationCount === "number" ? { donationCount: input.donationCount } : {};
  if (existing) {
    await updateDoc(ref, { ...donorPayload(input), ...count });
    return;
  }
  // Did an admin already add this person (same number, no account)? Take over that entry, then remove it.
  const old = (await getDocs(query(donorsCol(), where("phone", "==", input.phone), limit(10)))).docs
    .map((d) => toDonor(d.id, d.data()))
    .filter((d) => !d.uid && d.id !== uid);
  let lastDonation = input.lastDonation || null;
  let donationCount = typeof input.donationCount === "number" ? input.donationCount : input.lastDonation ? 1 : 0;
  for (const o of old) {
    if (o.lastDonation && (!lastDonation || o.lastDonation > lastDonation)) lastDonation = o.lastDonation;
    donationCount = Math.max(donationCount, o.donationCount || 0);
  }
  await setDoc(ref, {
    ...donorPayload({ ...input, lastDonation }),
    uid,
    addedBy: uid,
    donationCount,
    createdAt: serverTimestamp(),
  });
  for (const o of old) await deleteDoc(doc(getDb(), "donors", o.id)).catch(() => {});
}

/** Is this number already in the donor list? (admins use it before adding someone) */
export async function findDonorByPhone(phone: string) {
  const snap = await getDocs(query(donorsCol(), where("phone", "==", phone), limit(1)));
  return snap.empty ? null : toDonor(snap.docs[0].id, snap.docs[0].data());
}

/** Admin: add donor without account */
export async function adminAddDonor(adminUid: string, input: DonorInput) {
  await addDoc(donorsCol(), {
    ...donorPayload(input),
    uid: null,
    addedBy: adminUid,
    donationCount: input.donationCount ?? (input.lastDonation ? 1 : 0),
    createdAt: serverTimestamp(),
  });
}

export async function updateDonor(id: string, input: DonorInput) {
  const extra: Record<string, unknown> = {};
  if (typeof input.donationCount === "number") extra.donationCount = input.donationCount;
  await updateDoc(doc(getDb(), "donors", id), { ...donorPayload(input), ...extra });
}

export async function recordDonation(d: Donor, date: string) {
  await updateDoc(doc(getDb(), "donors", d.id), {
    lastDonation: date,
    paused: false,
    availableFrom: computeAvailableFrom(date, d.gender, false),
    donationCount: (d.donationCount || 0) + 1,
    updatedAt: serverTimestamp(),
  });
}

export async function setPaused(d: Donor, paused: boolean) {
  await updateDoc(doc(getDb(), "donors", d.id), {
    paused,
    availableFrom: computeAvailableFrom(d.lastDonation, d.gender, paused),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDonor(id: string) {
  await deleteDoc(doc(getDb(), "donors", id));
}

export async function donorStats() {
  const today = todayISO();
  const [total, avail] = await Promise.all([
    getCountFromServer(donorsCol()),
    getCountFromServer(query(donorsCol(), where("availableFrom", "<=", today))),
  ]);
  return { total: total.data().count, available: avail.data().count };
}

// ---------------- requests ----------------

const reqCol = () => collection(getDb(), "requests");

export async function listRequests(max = 40): Promise<BloodRequest[]> {
  const snap = await getDocs(query(reqCol(), orderBy("createdAt", "desc"), limit(max)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      ...(x as Omit<BloodRequest, "id" | "createdAtMs">),
      createdAtMs: x.createdAt?.toMillis?.() ?? Date.now(),
      notifiedAtMs: x.notifiedAt?.toMillis?.() ?? undefined,
    };
  });
}

export async function createRequest(
  uid: string,
  r: Omit<BloodRequest, "id" | "status" | "createdBy" | "createdAtMs" | "notifiedCount">,
) {
  const ref = await addDoc(reqCol(), {
    ...r,
    status: "open",
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

/** Blood request whose "needed on" day has passed (still open) — hidden from the live board */
export function isExpired(r: Pick<BloodRequest, "status" | "needDate">, today = todayISO()) {
  return r.status === "open" && r.needDate < today;
}

/** Oxygen / grave requests leave the live list after 3 days */
export function isServiceStale(r: Pick<ServiceRequest, "createdAtMs">) {
  return Date.now() - r.createdAtMs > 3 * 24 * 3600 * 1000;
}

/** "Still needed": open again with today's date */
export async function reopenRequest(r: BloodRequest) {
  const today = todayISO();
  await updateDoc(doc(getDb(), "requests", r.id), { status: "open", needDate: today, bagsFilled: 0 });
  return { ...r, status: "open" as const, needDate: today, bagsFilled: 0 };
}

/** Requests posted by this user (newest first) */
export async function listMyRequests(uid: string): Promise<BloodRequest[]> {
  const snap = await getDocs(query(reqCol(), where("createdBy", "==", uid), limit(50)));
  return snap.docs
    .map((d) => {
      const x = d.data();
      return {
        id: d.id,
        ...(x as Omit<BloodRequest, "id" | "createdAtMs">),
        createdAtMs: x.createdAt?.toMillis?.() ?? Date.now(),
        notifiedAtMs: x.notifiedAt?.toMillis?.() ?? undefined,
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/** "One more bag found": closes the request automatically when all bags are found */
export async function setBagsFilled(r: BloodRequest, filled: number) {
  const n = Math.max(0, Math.min(r.bags, filled));
  await updateDoc(doc(getDb(), "requests", r.id), { bagsFilled: n, status: n >= r.bags ? "done" : "open" });
  return { ...r, bagsFilled: n, status: (n >= r.bags ? "done" : "open") as BloodRequest["status"] };
}

/** Top donors by number of donations */
export async function topDonors(max = 5): Promise<Donor[]> {
  const snap = await getDocs(query(donorsCol(), where("donationCount", ">", 0), orderBy("donationCount", "desc"), limit(max)));
  return snap.docs.map((d) => toDonor(d.id, d.data()));
}

export async function setRequestStatus(id: string, status: "open" | "done") {
  await updateDoc(doc(getDb(), "requests", id), { status });
}

export async function deleteRequest(id: string) {
  await deleteDoc(doc(getDb(), "requests", id));
}

// ---------------- services (oxygen / grave) ----------------

const svcCol = () => collection(getDb(), "serviceRequests");

export async function listServiceRequests(max = 40): Promise<ServiceRequest[]> {
  const snap = await getDocs(query(svcCol(), orderBy("createdAt", "desc"), limit(max)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      ...(x as Omit<ServiceRequest, "id" | "createdAtMs">),
      createdAtMs: x.createdAt?.toMillis?.() ?? Date.now(),
    };
  });
}

export async function createServiceRequest(
  uid: string,
  r: Omit<ServiceRequest, "id" | "status" | "createdBy" | "createdAtMs" | "notifiedCount">,
) {
  const ref = await addDoc(svcCol(), { ...r, status: "open", createdBy: uid, createdAt: serverTimestamp() });
  return ref.id;
}

export async function setServiceStatus(id: string, status: "open" | "done") {
  await updateDoc(doc(getDb(), "serviceRequests", id), { status });
}

export async function deleteServiceRequest(id: string) {
  await deleteDoc(doc(getDb(), "serviceRequests", id));
}

/** Registered volunteers for a service */
export async function listVolunteers(type: ServiceType): Promise<Donor[]> {
  const snap = await getDocs(query(donorsCol(), where("helps", "array-contains", type), limit(100)));
  return snap.docs.map((d) => toDonor(d.id, d.data())).sort((a, b) => a.name.localeCompare(b.name));
}

/** Ask the server to send push notifications for a new request */
export async function sendNotify(idToken: string, kind: "blood" | "service", requestId: string): Promise<number | null> {
  try {
    const res = await fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ kind, requestId }),
    });
    const j = await res.json();
    return typeof j.count === "number" ? j.count : null;
  } catch {
    return null;
  }
}

/** Alerts for one blood request can be sent again after this gap, a few times at most */
export const RESEND_GAP_MS = 3 * 3600 * 1000;
export const RESEND_MAX = 3;

export type ResendResult = { count: number } | { error: "wait"; nextAtMs: number } | { error: "max" | "closed" | "failed" };

/** Owner asks to send the alerts for a blood request again */
export async function resendNotify(idToken: string, requestId: string): Promise<ResendResult> {
  try {
    const res = await fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ kind: "blood", requestId, resend: true }),
    });
    const j = await res.json();
    if (typeof j.count === "number") return { count: j.count };
    if (j.error === "wait") return { error: "wait", nextAtMs: Number(j.nextAtMs) || Date.now() + RESEND_GAP_MS };
    if (j.error === "max" || j.error === "closed") return { error: j.error };
    return { error: "failed" };
  } catch {
    return { error: "failed" };
  }
}

// ---------------- emergency contacts ----------------

const contactsCol = () => collection(getDb(), "contacts");

/** People-type teams: their number may belong to a registered donor */
export const PERSON_CATEGORIES = ["blood", "oxygen", "grave"];

/** Registered (own account) donors for these phones, keyed by normalized phone */
export async function registeredByPhone(phones: string[]): Promise<Record<string, Donor>> {
  const list = [...new Set(phones.map((p) => normalizePhone(p)).filter((p): p is string => !!p))];
  const out: Record<string, Donor> = {};
  for (let i = 0; i < list.length; i += 30) {
    const snap = await getDocs(query(donorsCol(), where("phone", "in", list.slice(i, i + 30))));
    snap.docs.forEach((d) => {
      const dn = toDonor(d.id, d.data());
      if (dn.uid) out[dn.phone] = dn;
    });
  }
  return out;
}

export async function listContacts(): Promise<EmergencyContact[]> {
  const snap = await getDocs(contactsCol());
  const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmergencyContact, "id">) }));
  // Same number = same person: show the name the person registered with
  try {
    const reg = await registeredByPhone(list.filter((c) => PERSON_CATEGORIES.includes(c.category)).map((c) => c.phone));
    list.forEach((c) => {
      const d = PERSON_CATEGORIES.includes(c.category) ? reg[normalizePhone(c.phone) ?? ""] : undefined;
      if (d?.name) c.name = d.name;
    });
  } catch {
    /* keep admin-typed names */
  }
  return list.sort((a, b) => (a.order ?? 9e15) - (b.order ?? 9e15) || a.name.localeCompare(b.name));
}

export async function addContact(c: Omit<EmergencyContact, "id">) {
  await addDoc(contactsCol(), { order: Date.now(), ...c, createdAt: serverTimestamp() });
}

export async function updateContact(id: string, c: Omit<EmergencyContact, "id">) {
  await updateDoc(doc(getDb(), "contacts", id), c);
}

export async function deleteContact(id: string) {
  await deleteDoc(doc(getDb(), "contacts", id));
}

// ---------------- app settings (admin can change) ----------------

export type Village = { bn: string; en: string };
/** true = that service is open to every area (people pick district/upazila themselves) */
export type ServiceAreas = { oxygen: boolean; grave: boolean };
export type AppSettings = { oxygenVillages: Village[]; showTopDonors: boolean; maintenance: boolean; allAreas: ServiceAreas };

export async function getSettings(): Promise<AppSettings> {
  const fallback: AppSettings = { oxygenVillages: SITE.oxygenVillages.map((v) => ({ ...v })), showTopDonors: false, maintenance: false, allAreas: { oxygen: false, grave: false } };
  try {
    const s = await getDoc(doc(getDb(), "settings", "app"));
    const d = s.data() as Partial<AppSettings> | undefined;
    return {
      oxygenVillages: d?.oxygenVillages?.length ? d.oxygenVillages : fallback.oxygenVillages,
      showTopDonors: d?.showTopDonors === true,
      maintenance: d?.maintenance === true,
      allAreas: { oxygen: d?.allAreas?.oxygen === true, grave: d?.allAreas?.grave === true },
    };
  } catch {
    return fallback;
  }
}

/** Maintenance mode: everyone except admins sees a "work in progress" page */
export async function setMaintenance(on: boolean) {
  await setDoc(doc(getDb(), "settings", "app"), { maintenance: on, updatedAt: serverTimestamp() }, { merge: true });
}

export async function setServiceAllAreas(type: ServiceType, on: boolean) {
  await setDoc(doc(getDb(), "settings", "app"), { allAreas: { [type]: on }, updatedAt: serverTimestamp() }, { merge: true });
}

export async function setShowTopDonors(on: boolean) {
  await setDoc(doc(getDb(), "settings", "app"), { showTopDonors: on, updatedAt: serverTimestamp() }, { merge: true });
}

export async function saveOxygenVillages(villages: Village[]) {
  await setDoc(doc(getDb(), "settings", "app"), { oxygenVillages: villages, updatedAt: serverTimestamp() }, { merge: true });
}

// ---------------- forgot password (admin approval) ----------------

export type PasswordReset = {
  id: string;
  uid: string;
  phone: string;
  name: string;
  status: "pending" | "approved" | "rejected" | "done";
  createdAtMs: number;
};

const resetFrom = (id: string, x: Record<string, unknown>): PasswordReset => ({
  id,
  ...(x as Omit<PasswordReset, "id" | "createdAtMs">),
  createdAtMs: (x.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Date.now(),
});

export async function createPasswordReset(uid: string, phone: string, name: string) {
  const ref = await addDoc(collection(getDb(), "passwordResets"), {
    uid,
    phone,
    name: name.trim().slice(0, 80),
    status: "pending",
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

/** Checks one request every few seconds (the waiting page changes by itself when admin approves) */
export function watchPasswordReset(id: string, cb: (r: PasswordReset | null) => void) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let seen = false;
  const check = async () => {
    let r: PasswordReset | null | undefined;
    try {
      const s = await getDoc(doc(getDb(), "passwordResets", id));
      r = s.exists() ? resetFrom(s.id, s.data()) : null;
      seen = true;
    } catch {
      if (!seen) r = null; // could not read it at all; a later network hiccup just retries
    }
    if (stopped) return;
    if (r !== undefined) cb(r);
    if (r?.status === "pending" || r === undefined) timer = setTimeout(check, document.hidden ? 15000 : 4000);
  };
  check();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

export async function listPendingResets(): Promise<PasswordReset[]> {
  const snap = await getDocs(query(collection(getDb(), "passwordResets"), where("status", "==", "pending"), limit(50)));
  return snap.docs.map((d) => resetFrom(d.id, d.data())).sort((a, b) => a.createdAtMs - b.createdAtMs);
}

export async function resetApi(idToken: string, body: { action: string; id: string; password?: string }) {
  const res = await fetch("/api/reset", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  return (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
}

// ---------------- admins ----------------

export async function listAdmins(): Promise<AdminEntry[]> {
  const snap = await getDocs(collection(getDb(), "admins"));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminEntry, "id">) }));
}

export async function makeAdmin(uid: string, name: string, phone: string, by: string) {
  await setDoc(doc(getDb(), "admins", uid), { name, phone, addedBy: by, createdAt: serverTimestamp() });
}

export async function removeAdmin(uid: string) {
  await deleteDoc(doc(getDb(), "admins", uid));
}

export async function checkAdmin(uid: string) {
  try {
    const s = await getDoc(doc(getDb(), "admins", uid));
    return s.exists();
  } catch {
    return false;
  }
}
