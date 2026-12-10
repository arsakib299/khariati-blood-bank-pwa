"use client";

import { useEffect, useRef, useState } from "react";

const TRIGGER = 75; // how far to pull (px) before letting go refreshes

/** Pull down at the top of a page to refresh it (like other phone apps) */
export function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ y: number; x: number } | null>(null);
  const dist = useRef(0);

  useEffect(() => {
    // Something else on the page that scrolls or drags (map, open sheet, scroll box): leave it alone
    const blocked = (el: Element | null) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        if (n.closest(".leaflet-container, [role=dialog], .fixed")) return true;
        const s = getComputedStyle(n);
        if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight && n.scrollTop > 0) return true;
      }
      return false;
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target as Element)) return (start.current = null);
      start.current = { y: e.touches[0].clientY, x: e.touches[0].clientX };
      dist.current = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0].clientY - start.current.y;
      const dx = Math.abs(e.touches[0].clientX - start.current.x);
      if (dy <= 0 || window.scrollY > 0 || dx > dy) {
        start.current = dy < 0 || dx > dy ? null : start.current;
        dist.current = 0;
        setPull(0);
        return;
      }
      if (e.cancelable) e.preventDefault();
      setDragging(true);
      dist.current = Math.min(130, dy * 0.5); // resistance, feels natural
      setPull(dist.current);
    };
    const onEnd = () => {
      if (!start.current) return;
      start.current = null;
      setDragging(false);
      if (dist.current >= TRIGGER) {
        setRefreshing(true);
        setPull(TRIGGER);
        navigator.vibrate?.(15);
        setTimeout(() => location.reload(), 150);
      } else {
        setPull(0);
      }
      dist.current = 0;
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  if (!pull && !refreshing) return null;
  const ready = pull >= TRIGGER;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center"
      style={{ transform: `translateY(${pull - 20}px)`, transition: dragging ? "none" : "transform .2s ease" }}
    >
      <div className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white shadow-lg">
        {refreshing ? (
          <span className="block h-5 w-5 animate-spin rounded-full border-[3px] border-blood/25 border-t-blood" />
        ) : (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-blood"
            style={{ transform: `rotate(${ready ? 180 : (pull / TRIGGER) * 180}deg)`, opacity: Math.min(1, pull / 40) }}
          >
            <path d="M12 5v14M6 13l6 6 6-6" />
          </svg>
        )}
      </div>
    </div>
  );
}
