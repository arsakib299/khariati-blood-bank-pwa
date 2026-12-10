"use client";

import { useEffect, type ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { registerSW } from "@/lib/push";
import { NotifyPrompt } from "./NotifyPrompt";
import { UpdateWatcher } from "./UpdateWatcher";
import { PullToRefresh } from "./PullToRefresh";

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "development") {
      // Local testing: remove any old caching worker + cached files so changes always show
      navigator.serviceWorker.getRegistrations().then((regs) =>
        regs.forEach((r) => {
          if (!r.active?.scriptURL.includes("dev=1")) r.unregister();
        }),
      );
      if ("caches" in window) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
    }
    registerSW().catch(() => {});
  }, []);

  return (
    <I18nProvider>
      <AuthProvider>
        <NotifyPrompt />
        <UpdateWatcher />
        <PullToRefresh />
        {children}
      </AuthProvider>
    </I18nProvider>
  );
}
