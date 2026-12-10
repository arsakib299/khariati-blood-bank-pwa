"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Thin red loading bar at the top while moving to another page */
export function NavProgress() {
  const path = usePathname();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setLoading(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // New page shown → hide the bar
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the route changed, loading finished
    setLoading(false);
  }, [path]);

  if (!loading) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden bg-blood/15" role="progressbar" aria-label="loading">
      <div className="nav-progress h-full w-1/3 bg-blood" />
    </div>
  );
}
