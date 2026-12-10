import "server-only";
import * as webpush from "web-push";
import { adminAuth, adminDb } from "./firebaseAdmin";

type Sub = { id: string; uid: string; endpoint: string; keys: { p256dh: string; auth: string } };

export function pushReady() {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY &&
      (process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIRESTORE_EMULATOR_HOST),
  );
}

/** Sends a push notification to these users' phones. Returns how many people were reached. */
export async function pushToUids(uids: string[], payload: { title: string; body: string; url: string; tag?: string }) {
  if (!pushReady() || uids.length === 0) return 0;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  const db = adminDb();
  const list = [...new Set(uids)];
  const subs: Sub[] = [];
  for (let i = 0; i < list.length; i += 30) {
    const s = await db.collection("pushSubs").where("uid", "in", list.slice(i, i + 30)).get();
    s.docs.forEach((d) => subs.push({ id: d.id, ...(d.data() as Omit<Sub, "id">) }));
  }
  const body = JSON.stringify(payload);
  const reached = new Set<string>();
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, body, { TTL: 24 * 3600, urgency: "high" });
        reached.add(s.uid);
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.collection("pushSubs").doc(s.id).delete().catch(() => {});
      }
    }),
  );
  return reached.size;
}

/** All admin uids, including the main admin (found by Gmail) */
export async function adminUids() {
  const db = adminDb();
  const uids = (await db.collection("admins").get()).docs.map((d) => d.id);
  const superEmail = (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || "").toLowerCase();
  if (superEmail) {
    try {
      uids.push((await adminAuth().getUserByEmail(superEmail)).uid);
    } catch {
      /* main admin has not logged in yet */
    }
  }
  return uids;
}

/** Is this caller an admin? */
export async function isAdminToken(t: { uid: string; email?: string; email_verified?: boolean }) {
  const superEmail = (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || "").toLowerCase();
  if (t.email_verified && t.email?.toLowerCase() === superEmail) return true;
  return (await adminDb().collection("admins").doc(t.uid).get()).exists;
}
