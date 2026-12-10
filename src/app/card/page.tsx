"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getDonor, todayISO, type Donor } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { num, useI18n } from "@/lib/i18n";
import { APP_URL, cardFile, drawThanksCard } from "@/lib/thanksCard";
import {
  BloodGroupPicker,
  Busy,
  Field,
  Notice,
  Spinner,
} from "@/components/ui";
import { DatePicker } from "@/components/DatePicker";
import { IconDownload, IconShare, IconX } from "@/components/Icons";

type Form = { name: string; bloodGroup: string; count: number; date: string };

const fromDonor = (d: Donor): Form => ({
  name: d.name,
  bloodGroup: d.bloodGroup,
  count: Math.max(1, d.donationCount ?? 1),
  date: d.lastDonation || todayISO(),
});

/**
 * "Thank you" share card.
 * Donors: made from their own profile (name, group, total, date are filled in automatically).
 * Admins: can type any details, or open it from a donor in Admin > Donors.
 */
export default function CardPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const { ready, donor, isAdmin } = useAuth();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [busy, setBusy] = useState<"" | "share" | "save">("");
  const [msg, setMsg] = useState("");

  // Who is the card for?
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams(location.search);
    const id = q.get("donor");
    if (isAdmin && id) {
      getDonor(id).then((d) =>
        setForm(
          d
            ? fromDonor(d)
            : { name: "", bloodGroup: "A+", count: 1, date: todayISO() },
        ),
      );
    } else if (isAdmin && q.has("new")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- blank card for the admin to fill in
      setForm({ name: "", bloodGroup: "A+", count: 1, date: todayISO() });
    } else if (donor) {
      setForm(fromDonor(donor));
    } else if (isAdmin) {
      setForm({ name: "", bloodGroup: "A+", count: 1, date: todayISO() });
    }
  }, [ready, donor, isAdmin]);

  // Redraw shortly after any change
  useEffect(() => {
    if (!form || !canvas.current) return;
    const id = setTimeout(() => {
      drawThanksCard(canvas.current!, { ...form, photo }).then(() =>
        setDrawn(true),
      );
    }, 120);
    return () => clearTimeout(id);
  }, [form, photo]);

  if (!ready) return <Spinner />;

  if (!form) {
    return (
      <div className="card mx-auto grid max-w-md gap-3 p-6 text-center">
        <div className="text-5xl">🎉</div>
        <h1 className="text-xl font-bold">
          {bn ? "রক্তদাতার ধন্যবাদ কার্ড" : "Donor thank-you card"}
        </h1>
        <p className="text-muted">
          {bn
            ? "কার্ড বানাতে আগে রক্তদাতা হিসেবে নাম লেখান বা লগইন করুন।"
            : "Register or log in as a donor to make your card."}
        </p>
        <Link href="/profile" className="btn btn-primary py-3">
          {bn ? "নাম লেখান / লগইন" : "Register / Log in"}
        </Link>
      </div>
    );
  }

  const editable = isAdmin;
  const noDonationYet = !editable && !donor?.lastDonation;
  const set = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));

  function pickPhoto(file?: File) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setPhoto(img);
    img.src = url;
  }

  async function save() {
    if (!canvas.current) return;
    setBusy("save");
    try {
      const file = await cardFile(canvas.current, form!.name);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setMsg(bn ? "✓ ছবি সেভ হয়েছে" : "✓ Image saved");
    } finally {
      setBusy("");
    }
  }

  async function share() {
    if (!canvas.current) return;
    setBusy("share");
    try {
      const file = await cardFile(canvas.current, form!.name);
      const text = bn
        ? `আমি রক্ত দিয়েছি 🩸 আপনিও রক্তদাতা হোন, খরিয়াটি ব্লাড ব্যাংকে নাম লেখান: ${APP_URL}`
        : `I donated blood 🩸 Become a donor too with Khariati Blood Bank: ${APP_URL}`;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text }).catch(() => {});
      } else {
        await save();
      }
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <div>
        <h1 className="text-2xl font-bold">
          🎉 {bn ? "ধন্যবাদ কার্ড" : "Thank-you card"}
        </h1>
        <p className="text-[14px] text-muted">
          {bn
            ? "শেয়ার করুন, যেন আরও মানুষ রক্তদাতা হন।"
            : "Share it so more people become donors."}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,520px)_1fr] lg:items-start">
        {/* live preview */}
        <div className="relative overflow-hidden rounded-[22px] border border-line bg-white shadow-sm">
          <canvas
            ref={canvas}
            className="block h-auto w-full"
            style={{ aspectRatio: "1080 / 1350" }}
          />
          {!drawn && (
            <div className="absolute inset-0 grid place-items-center bg-paper">
              <Spinner />
            </div>
          )}
        </div>
        <div className="grid gap-3">
          {noDonationYet && (
            <Notice>
              {bn
                ? 'প্রোফাইলে "আজ রক্ত দিয়েছি" চাপলে তারিখ ও মোট সংখ্যা ঠিক হয়ে যাবে।'
                : 'Tap "I donated today" in your profile so the date and total are right.'}{" "}
              <Link
                href="/profile"
                className="font-semibold text-blood underline"
              >
                {bn ? "প্রোফাইল" : "Profile"}
              </Link>
            </Notice>
          )}

          {/* photo */}
          <div className="card flex items-center gap-3 p-3">
            <span className="text-2xl">📷</span>
            <div className="flex-1">
              <div className="font-semibold">
                {bn ? "ছবি (ইচ্ছা হলে)" : "Photo (optional)"}
              </div>
              <div className="text-[12px] text-muted">
                {bn
                  ? "ছবি শুধু আপনার ফোনেই থাকে, কোথাও যায় না"
                  : "Stays on your phone, never uploaded"}
              </div>
            </div>
            <label className="btn btn-outline cursor-pointer py-2 text-sm">
              {photo ? (bn ? "বদলান" : "Change") : bn ? "ছবি দিন" : "Add"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => pickPhoto(e.target.files?.[0])}
              />
            </label>
            {photo && (
              <button
                onClick={() => setPhoto(null)}
                className="btn btn-outline h-10 w-10 p-0 text-blood"
                aria-label={bn ? "ছবি সরান" : "Remove photo"}
              >
                <IconX size={16} />
              </button>
            )}
          </div>

          {/* details: admins can change everything; donors see their own data */}
          {editable ? (
            <div className="card grid gap-3 p-4">
              <Field label={bn ? "নাম" : "Name"}>
                <input
                  className="input"
                  value={form.name}
                  maxLength={40}
                  onChange={(e) => set({ name: e.target.value })}
                />
              </Field>
              <div>
                <span className="label">
                  {bn ? "রক্তের গ্রুপ" : "Blood group"}
                </span>
                <BloodGroupPicker
                  value={form.bloodGroup}
                  onChange={(g) => set({ bloodGroup: g })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="label">
                    {bn ? "মোট রক্তদান" : "Total donations"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        set({ count: Math.max(1, form.count - 1) })
                      }
                      className="btn btn-outline h-11 w-11 p-0 text-xl"
                    >
                      −
                    </button>
                    <span className="min-w-8 text-center text-xl font-bold tabular-nums">
                      {num(form.count, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        set({ count: Math.min(300, form.count + 1) })
                      }
                      className="btn btn-outline h-11 w-11 p-0 text-xl"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <span className="label">{bn ? "তারিখ" : "Date"}</span>
                  <DatePicker
                    value={form.date}
                    onChange={(v) => set({ date: v || todayISO() })}
                    max={todayISO()}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={share}
              disabled={!drawn || !!busy}
              className="btn btn-primary py-3"
            >
              <Busy on={busy === "share"}>
                <IconShare size={18} /> {bn ? "শেয়ার করুন" : "Share"}
              </Busy>
            </button>
            <button
              onClick={save}
              disabled={!drawn || !!busy}
              className="btn btn-outline py-3"
            >
              <Busy on={busy === "save"}>
                <IconDownload size={18} /> {bn ? "ডাউনলোড" : "Download"}
              </Busy>
            </button>
          </div>
          {msg && (
            <p className="text-center text-sm font-semibold text-ok">{msg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
