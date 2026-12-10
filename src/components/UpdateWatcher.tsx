"use client";

import { useEffect } from "react";

const MINE = process.env.NEXT_PUBLIC_BUILD_ID || "dev";
const CHECK_EVERY = 10 * 60 * 1000; // at most once per 10 minutes

/**
 * Keeps an installed app on the newest version without bothering anyone:
 * - checks quietly when the app is opened again (at most every 10 minutes)
 * - if a new version is live, the next page the person taps opens fresh (one normal page load,
 *   and the current page stays on screen until the new one is ready: never a blank screen)
 * - it never reloads by itself
 */
export function UpdateWatcher() {
  useEffect(() => {
    if (MINE === "dev") return;
    let stale = false;
    let last = 0;

    async function check() {
      if (stale || Date.now() - last < CHECK_EVERY) return;
      last = Date.now();
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const { build } = (await r.json()) as { build?: string };
        if (!build || build === "dev" || build === MINE) return;
        stale = true;
        navigator.serviceWorker?.getRegistration().then((reg) => reg?.update()).catch(() => {});
      } catch {
        /* offline: try later */
      }
    }

    // A tap on an app link while an update is waiting: open that page fresh
    const onClick = (e: MouseEvent) => {
      if (!stale || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      location.href = url.href;
    };
    const onVisible = () => document.visibilityState === "visible" && check();

    const first = setTimeout(() => check(), 5000);
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
