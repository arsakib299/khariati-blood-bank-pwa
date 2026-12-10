import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { phoneToEmail } from "@/lib/phoneEmail";
import { adminUids, isAdminToken, pushToUids } from "@/lib/pushServer";

export const runtime = "nodejs";

const DAY = 24 * 3600 * 1000;

/**
 * Password reset with admin approval (no SMS cost).
 *  created  — the person who forgot: tells admins a request is waiting
 *  approve  — admin: allows this request (the requester's phone gets an alert)
 *  reject   — admin: refuses it
 *  complete — the person who forgot, on the SAME phone: sets the new password
 */
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "unauthenticated" }, { status: 401 });
  let caller;
  try {
    caller = await adminAuth().verifyIdToken(token);
  } catch {
    return Response.json({ error: "unauthenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { action?: string; id?: string; password?: string };
  if (!body.id || typeof body.id !== "string") return Response.json({ error: "bad-request" }, { status: 400 });

  const db = adminDb();
  const ref = db.collection("passwordResets").doc(body.id);
  const snap = await ref.get();
  if (!snap.exists) return Response.json({ error: "not-found" }, { status: 404 });
  const r = snap.data()!;

  switch (body.action) {
    case "created": {
      if (r.uid !== caller.uid || r.notifiedAt) return Response.json({ ok: true });
      await ref.update({ notifiedAt: FieldValue.serverTimestamp() });
      // Anti-spam: at most 3 alerts per number per day
      const recent = (await db.collection("passwordResets").where("phone", "==", r.phone).get()).docs.filter(
        (d) => (d.get("createdAt")?.toMillis?.() ?? 0) > Date.now() - DAY,
      ).length;
      if (recent > 3) return Response.json({ ok: true, limited: true });
      const count = await pushToUids(await adminUids(), {
        title: "🔑 পাসওয়ার্ড রিসেটের অনুরোধ",
        body: `${r.phone} নাম্বারের পাসওয়ার্ড ভুলে গেছেন। অ্যাডমিন প্যানেলে দেখুন।`,
        url: "/admin?tab=reset",
        tag: `reset-${body.id}`,
      });
      return Response.json({ ok: true, count });
    }

    case "approve":
    case "reject": {
      if (!(await isAdminToken(caller))) return Response.json({ error: "forbidden" }, { status: 403 });
      if (r.status !== "pending") return Response.json({ error: "not-pending" }, { status: 409 });
      if (body.action === "approve") {
        try {
          await adminAuth().getUserByEmail(phoneToEmail(r.phone));
        } catch {
          return Response.json({ error: "no-account" }, { status: 404 });
        }
        await ref.update({
          status: "approved",
          decidedBy: caller.uid,
          decidedAt: FieldValue.serverTimestamp(),
          expiresAt: Timestamp.fromMillis(Date.now() + DAY),
        });
        await pushToUids([r.uid], {
          title: "✅ পাসওয়ার্ড রিসেট অনুমোদন হয়েছে",
          body: "এখনই অ্যাপে ঢুকে নতুন পাসওয়ার্ড দিন।",
          url: "/forgot-password",
          tag: `reset-${body.id}`,
        });
      } else {
        await ref.update({ status: "rejected", decidedBy: caller.uid, decidedAt: FieldValue.serverTimestamp() });
        await pushToUids([r.uid], {
          title: "পাসওয়ার্ড রিসেট বাতিল হয়েছে",
          body: "সমস্যা হলে অ্যাপের সাপোর্ট নাম্বারে যোগাযোগ করুন।",
          url: "/forgot-password",
          tag: `reset-${body.id}`,
        });
      }
      return Response.json({ ok: true });
    }

    case "complete": {
      if (r.uid !== caller.uid) return Response.json({ error: "forbidden" }, { status: 403 });
      if (r.status !== "approved") return Response.json({ error: "not-approved" }, { status: 409 });
      if ((r.expiresAt?.toMillis?.() ?? 0) < Date.now()) return Response.json({ error: "expired" }, { status: 410 });
      const pw = body.password ?? "";
      if (typeof pw !== "string" || pw.length < 6 || pw.length > 64) return Response.json({ error: "weak-password" }, { status: 400 });
      const user = await adminAuth().getUserByEmail(phoneToEmail(r.phone));
      await adminAuth().updateUser(user.uid, { password: pw });
      await adminAuth().revokeRefreshTokens(user.uid); // log out old sessions
      await ref.update({ status: "done", doneAt: FieldValue.serverTimestamp() });
      return Response.json({ ok: true });
    }
  }
  return Response.json({ error: "bad-request" }, { status: 400 });
}
