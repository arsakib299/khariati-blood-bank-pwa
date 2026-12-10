import * as webpush from "web-push";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

/** 01XXXXXXXXX form, same as donors are stored */
const RESEND_GAP_MS = 3 * 3600 * 1000;
const RESEND_MAX = 3;

function normalizePhone(input: string): string | null {
  let s = input.replace(/\D/g, "");
  if (s.startsWith("88")) s = s.slice(2);
  if (/^1[3-9]\d{8}$/.test(s)) s = "0" + s;
  return /^01[3-9]\d{8}$/.test(s) ? s : null;
}

export const runtime = "nodejs";
export const maxDuration = 30;

const SUPER = (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || "").toLowerCase();

function dhakaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

function bnNum(s: string | number) {
  return String(s).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);
}

type Sub = { id: string; uid: string; endpoint: string; keys: { p256dh: string; auth: string } };

/** App accounts of the people listed in Admin > Numbers for this category (matched by phone number) */
async function teamUids(db: FirebaseFirestore.Firestore, category: string) {
  const phones = [
    ...new Set(
      (await db.collection("contacts").where("category", "==", category).get()).docs
        .map((d) => normalizePhone(String(d.get("phone") ?? "")))
        .filter((p): p is string => !!p),
    ),
  ];
  const uids: string[] = [];
  for (let i = 0; i < phones.length; i += 30) {
    const s = await db.collection("donors").where("phone", "in", phones.slice(i, i + 30)).get();
    s.docs.forEach((d) => d.get("uid") && uids.push(d.get("uid")));
  }
  return uids;
}

/**
 * POST { kind: "blood" | "service", requestId }
 * Blood: notifies available donors of the same blood group.
 * Service (oxygen / grave): notifies registered volunteers of that service + admins.
 */
export async function POST(request: Request) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || !(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIRESTORE_EMULATOR_HOST)) {
    return Response.json({ error: "push-not-configured", count: 0 }, { status: 200 });
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);

  // 1. Who is calling?
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "unauthenticated" }, { status: 401 });
  let caller;
  try {
    caller = await adminAuth().verifyIdToken(token);
  } catch {
    return Response.json({ error: "unauthenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { requestId?: string; kind?: string; resend?: boolean };
  const kind = body.kind === "service" ? "service" : "blood";
  // Send again (blood only): once every 3 hours, at most 3 times, only while still needed
  const resend = kind === "blood" && body.resend === true;
  if (!body.requestId || typeof body.requestId !== "string") {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }

  const db = adminDb();
  const reqRef = db.collection(kind === "blood" ? "requests" : "serviceRequests").doc(body.requestId);

  // 2. Only the owner or an admin can send, and only once per request
  const isAdmin =
    (caller.email_verified && caller.email?.toLowerCase() === SUPER) ||
    (await db.collection("admins").doc(caller.uid).get()).exists;

  let req: FirebaseFirestore.DocumentData;
  try {
    req = await db.runTransaction(async (tx) => {
      const snap = await tx.get(reqRef);
      if (!snap.exists) throw new Error("not-found");
      const data = snap.data()!;
      if (data.createdBy !== caller.uid && !isAdmin) throw new Error("forbidden");
      if (resend) {
        if (data.status !== "open" || (data.needDate && data.needDate < dhakaToday())) throw new Error("closed");
        if ((data.resendCount ?? 0) >= RESEND_MAX) throw new Error("max");
        const last = data.notifiedAt?.toMillis?.() ?? 0;
        if (Date.now() - last < RESEND_GAP_MS) {
          const e = new Error("wait") as Error & { nextAtMs?: number };
          e.nextAtMs = last + RESEND_GAP_MS;
          throw e;
        }
        tx.update(reqRef, { notifiedAt: FieldValue.serverTimestamp(), resendCount: FieldValue.increment(1) });
      } else {
        if (data.notifiedAt) throw new Error("already");
        tx.update(reqRef, { notifiedAt: FieldValue.serverTimestamp() });
      }
      return data;
    });
  } catch (e) {
    const msg = (e as Error).message;
    const status = msg === "not-found" ? 404 : msg === "forbidden" ? 403 : 409;
    return Response.json({ error: msg, nextAtMs: (e as { nextAtMs?: number }).nextAtMs }, { status });
  }

  // 3. Who should get it?
  const uids = new Set<string>();
  let payload: string;

  if (kind === "blood") {
    // Anti-spam: no login is needed to ask for blood, so limit alerts per phone number
    const since = Date.now() - 2 * 3600 * 1000;
    const recent = (await db.collection("requests").where("phone", "==", req.phone).get()).docs.filter(
      (d) => (d.get("createdAt")?.toMillis?.() ?? 0) > since,
    ).length;
    if (recent > 3 && !resend) {
      await reqRef.update({ notifiedCount: 0 });
      return Response.json({ count: 0, limited: true });
    }
    const today = dhakaToday();
    const snap = await db.collection("donors").where("bloodGroup", "==", req.bloodGroup).get();
    snap.docs
      .map((d) => d.data())
      .filter((d) => d.uid && (d.availableFrom || "0000-00-00") <= today)
      .forEach((d) => uids.add(d.uid));
    // …and the blood bank's emergency-blood people
    (await teamUids(db, "blood")).forEach((u) => uids.add(u));
    const left = Math.max(1, (req.bags ?? 1) - (req.bagsFilled ?? 0));
    payload = JSON.stringify({
      title: resend ? `🩸 এখনো ${req.bloodGroup} রক্ত পাওয়া যায়নি` : `🩸 জরুরি ${req.bloodGroup} রক্ত দরকার`,
      body: `${req.hospital} · ${bnNum(resend ? left : req.bags)} ব্যাগ · ফোন: ${req.phone}`,
      url: `/requests#${body.requestId}`,
      tag: resend ? `req-${body.requestId}-${(req.resendCount ?? 0) + 1}` : `req-${body.requestId}`,
    });
  } else {
    // Anti-spam: no login is needed for oxygen/grave, so limit alerts per phone number
    const since = Date.now() - 2 * 3600 * 1000;
    const recent = (await db.collection("serviceRequests").where("phone", "==", req.phone).get()).docs.filter(
      (d) => (d.get("createdAt")?.toMillis?.() ?? 0) > since,
    ).length;
    if (recent > 3) {
      await reqRef.update({ notifiedCount: 0 });
      return Response.json({ count: 0, limited: true });
    }
    // Oxygen / grave alerts go to the people listed for that service + the admins
    (await teamUids(db, req.type)).forEach((u) => uids.add(u));
    (await db.collection("admins").get()).docs.forEach((d) => uids.add(d.id));
    const superEmail = (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || "").toLowerCase();
    if (superEmail) {
      try {
        uids.add((await adminAuth().getUserByEmail(superEmail)).uid);
      } catch {
        /* main admin has not logged in yet */
      }
    }
    payload = JSON.stringify({
      title: req.type === "oxygen" ? "🫁 অক্সিজেন সিলিন্ডার দরকার" : "🤲 কবর খোঁড়ার জন্য লোক দরকার",
      body: `${req.name ? req.name + " · " : ""}${req.place} · ফোন: ${req.phone}`,
      url: `/services#${body.requestId}`,
      tag: `svc-${body.requestId}`,
    });
  }
  uids.delete(caller.uid);
  const list = [...uids];

  // 4. Their push subscriptions
  const subs: Sub[] = [];
  for (let i = 0; i < list.length; i += 30) {
    const s = await db.collection("pushSubs").where("uid", "in", list.slice(i, i + 30)).get();
    s.docs.forEach((d) => subs.push({ id: d.id, ...(d.data() as Omit<Sub, "id">) }));
  }

  const reached = new Set<string>();
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, {
          TTL: 6 * 3600,
          urgency: "high",
        });
        reached.add(s.uid);
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.collection("pushSubs").doc(s.id).delete().catch(() => {});
      }
    }),
  );

  await reqRef.update({ notifiedCount: reached.size });
  return Response.json({ count: reached.size });
}
