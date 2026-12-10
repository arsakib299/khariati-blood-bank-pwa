"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BLOOD_GROUPS } from "@/config/site";
import { useI18n } from "@/lib/i18n";
import { IconEye, IconEyeOff, IconX } from "./Icons";

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-muted">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-blood/20 border-t-blood" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="card px-4 py-10 text-center text-sm text-muted">{children}</div>;
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] sm:items-center" onClick={onClose}>
      <div
        className="pb-safe max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper px-4 pt-3 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white text-muted" aria-label="close">
            <IconX size={18} />
          </button>
        </div>
        <div className="pb-4">{children}</div>
      </div>
    </div>
  );
}

export function GroupBadge({ group, size = "md" }: { group: string; size?: "sm" | "md" | "lg" }) {
  const cls =
    size === "lg" ? "h-16 w-16 text-2xl" : size === "sm" ? "h-9 w-9 text-sm" : "h-12 w-12 text-lg";
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-2xl bg-blood-soft font-bold text-blood ${cls}`}>
      {group}
    </span>
  );
}

export function BloodGroupPicker({
  value,
  onChange,
  allowAll,
}: {
  value: string;
  onChange: (g: string) => void;
  allowAll?: boolean;
}) {
  const { t } = useI18n();
  const opts = allowAll ? ["", ...BLOOD_GROUPS] : [...BLOOD_GROUPS];
  return (
    <div className={`grid gap-2 grid-cols-4`}>
      {opts.map((g) => {
        const on = value === g;
        return (
          <button
            type="button"
            key={g || "all"}
            onClick={() => onChange(g)}
            className={`rounded-xl border py-2.5 text-[15px] font-bold transition ${
              on ? "border-blood bg-blood text-white shadow-[0_4px_12px_-4px_rgba(193,18,31,0.6)]" : "border-line bg-white text-ink"
            } ${allowAll && !g ? "col-span-4 py-2 text-sm font-semibold" : ""}`}
          >
            {g || t("all")}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-blood">{error}</span>}
    </label>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "ok" | "error"; children: ReactNode }) {
  const cls =
    tone === "ok"
      ? "border-ok/25 bg-ok-soft text-ok"
      : tone === "error"
        ? "border-blood/25 bg-blood-soft text-blood-dark"
        : "border-wait/25 bg-wait-soft text-wait";
  return <div className={`rounded-xl border px-3.5 py-2.5 text-sm ${cls}`}>{children}</div>;
}

/** Green WhatsApp button shown beside the call button — opens a WhatsApp chat directly */
export function WhatsAppLink({ phone, size = "md" }: { phone: string; size?: "sm" | "md" }) {
  const n = phone.startsWith("0") ? "88" + phone : phone;
  const box = size === "sm" ? "h-10 w-10" : "h-[42px] w-12";
  return (
    <a
      href={`https://wa.me/${n}`}
      target="_blank"
      rel="noreferrer"
      aria-label="WhatsApp"
      title="WhatsApp"
      className={`inline-grid shrink-0 place-items-center rounded-xl bg-[#25d366] text-white shadow-[0_4px_12px_-4px_rgba(37,211,102,0.7)] transition hover:brightness-105 active:scale-95 ${box}`}
    >
      <svg width={size === "sm" ? 20 : 22} height={size === "sm" ? 20 : 22} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
      </svg>
    </a>
  );
}

/** "This number has WhatsApp" tick box */
export function WhatsAppCheckbox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const { lang } = useI18n();
  return (
    <label
      className={`mt-2 flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 transition ${
        checked ? "border-[#25d366] bg-[#e9fbef]" : "border-line bg-white"
      }`}
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-[#1fae55]" />
      <span className="grid h-7 w-7 place-items-center rounded-full bg-[#25d366] text-white">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      </span>
      <span className="text-[14px] font-medium">
        {lang === "bn" ? "এই নাম্বারে WhatsApp আছে" : "This number has WhatsApp"}
      </span>
    </label>
  );
}

/** Password box with a small eye button to show / hide the password */
export function PasswordInput({
  value,
  onChange,
  autoComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
}) {
  const { lang } = useI18n();
  const [show, setShow] = useState(false);
  const label = show ? (lang === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password") : lang === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password";
  return (
    <div className="relative">
      <input
        className="input pr-11"
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={label}
        title={label}
        className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:bg-paper hover:text-ink"
      >
        {show ? <IconEyeOff size={18} /> : <IconEye size={18} />}
      </button>
    </div>
  );
}

/** Inside a button: shows a small spinning circle + "please wait" while busy */
export function Busy({ on, children }: { on: boolean; children: ReactNode }) {
  const { lang } = useI18n();
  if (!on) return <>{children}</>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-current border-r-transparent opacity-90" aria-hidden />
      {lang === "bn" ? "অপেক্ষা করুন…" : "Please wait…"}
    </span>
  );
}
