"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getSettings } from "@/lib/data";
import { Maintenance } from "./Maintenance";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { firebaseReady } from "@/lib/firebase";
import { SITE } from "@/config/site";
import { NavProgress } from "./NavProgress";
import { IconBell, IconDrop, IconHome, IconSearch, IconShield, IconSiren, IconUser, Logo } from "./Icons";

export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const { isAdmin, donor, user, ready } = useAuth();
  const path = usePathname();
  const [maintenance, setMaintenanceOn] = useState(false);

  useEffect(() => {
    if (!firebaseReady) return;
    getSettings()
      .then((st) => setMaintenanceOn(st.maintenance))
      .catch(() => {});
  }, []);
  // Admins (and the login page) still work during maintenance so the switch can be turned off
  const blocked = maintenance && ready && !isAdmin && !path.startsWith("/profile") && !path.startsWith("/forgot-password");

  // Phone bottom menu (big red button in the middle = ask for blood)
  const nav = [
    { href: "/", label: t("navHome"), icon: IconHome },
    { href: "/donors", label: t("navDonors"), icon: IconSearch },
    { href: "/requests/new", label: t("navNeedBlood"), icon: IconDrop, accent: true },
    { href: "/requests", label: t("navRequests"), icon: IconBell },
    { href: "/services", label: t("navEmergency"), icon: IconSiren },
  ];
  // Desktop top menu
  const topNav = [
    { href: "/", label: t("navHome") },
    { href: "/donors", label: t("navDonors") },
    { href: "/requests", label: t("navRequestsLong") },
    { href: "/services", label: t("navEmergency") },
  ];

  const active = (href: string) =>
    href === "/" ? path === "/" : href === "/requests" ? path === "/requests" : path.startsWith(href);

  const langToggle = (
    <button
      onClick={() => setLang(lang === "bn" ? "en" : "bn")}
      className="flex h-9 items-center rounded-full border border-line bg-white p-0.5 text-xs font-semibold"
      aria-label="Change language"
    >
      <span className={`rounded-full px-2.5 py-1.5 ${lang === "bn" ? "bg-blood text-white" : "text-muted"}`}>বাং</span>
      <span className={`rounded-full px-2.5 py-1.5 ${lang === "en" ? "bg-blood text-white" : "text-muted"}`}>EN</span>
    </button>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <NavProgress />
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center gap-2.5 px-4 py-2.5 md:max-w-6xl md:py-3">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <Logo size={38} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[17px] font-bold text-ink md:text-lg">{lang === "bn" ? SITE.nameBn : SITE.nameEn}</div>
              <div className="truncate text-xs text-muted">{lang === "bn" ? SITE.taglineBn : SITE.taglineEn}</div>
            </div>
          </Link>

          {/* Desktop menu */}
          <nav className="ml-6 hidden items-center gap-1 md:flex">
            {topNav.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={`rounded-full px-3.5 py-2 text-[15px] font-semibold transition ${
                  active(href) ? "bg-blood-soft text-blood" : "text-muted hover:bg-white hover:text-ink"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            {isAdmin && (
              <Link
                href="/admin"
                aria-label={t("navAdmin")}
                className={`flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-sm font-semibold ${
                  active("/admin") ? "border-blood bg-blood text-white" : "border-line bg-white text-blood"
                }`}
              >
                <IconShield size={18} />
                <span className="hidden md:inline">{t("navAdmin")}</span>
              </Link>
            )}
            {langToggle}
            <Link href="/requests/new" className="hidden h-9 items-center gap-1.5 rounded-full bg-blood px-4 text-sm font-semibold text-white shadow-[0_4px_12px_-4px_rgba(193,18,31,0.6)] hover:bg-blood-dark md:flex">
              <IconDrop size={16} /> {t("navNeedBlood")}
            </Link>
            <Link
              href="/profile"
              aria-label={t("navProfile")}
              className={`flex h-9 items-center gap-1.5 rounded-full border px-2 text-sm font-semibold md:px-3.5 ${
                active("/profile") ? "border-blood bg-blood-soft text-blood" : "border-line bg-white text-ink"
              }`}
            >
              <IconUser size={18} />
              <span className="hidden md:inline">{user ? (donor?.name.split(" ")[0] ?? t("navProfile")) : t("login")}</span>
            </Link>
          </div>
        </div>
      </header>

      {!firebaseReady && (
        <div className="mx-auto mt-3 w-full max-w-lg px-4 md:max-w-6xl">
          <div className="rounded-xl border border-wait/30 bg-wait-soft p-3 text-sm text-wait">{t("setupNeeded")}</div>
        </div>
      )}

      <main className="mx-auto w-full min-w-0 max-w-lg flex-1 px-4 pb-28 pt-4 md:max-w-6xl md:pb-12 md:pt-8">
        {maintenance && isAdmin && (
          <div className="mb-4 rounded-xl border border-wait/30 bg-wait-soft px-3.5 py-2.5 text-sm font-semibold text-wait">
            🛠️ {lang === "bn" ? "রক্ষণাবেক্ষণ মোড চালু আছে। সাধারণ মানুষ অ্যাপ দেখতে পাচ্ছেন না।" : "Maintenance mode is on. Other people cannot use the app."}
          </div>
        )}
        {blocked ? <Maintenance /> : children}
      </main>

      {/* Phone bottom menu */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1.5">
          {nav.map(({ href, label, icon: Icon, accent }) => {
            const on = active(href);
            return (
              <Link key={href} href={href} className="flex flex-col items-center gap-0.5 py-1">
                {accent ? (
                  <span
                    className={`-mt-5 grid h-12 w-12 place-items-center rounded-full border-4 border-white shadow-lg ${
                      on ? "bg-blood-dark" : "bg-blood"
                    } text-white`}
                  >
                    <Icon size={22} />
                  </span>
                ) : (
                  <span className={`grid h-8 w-12 place-items-center rounded-full transition ${on ? "bg-blood-soft text-blood" : "text-muted"}`}>
                    <Icon size={21} />
                  </span>
                )}
                <span className={`text-[11px] font-medium ${on ? "text-blood" : "text-muted"}`}>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
