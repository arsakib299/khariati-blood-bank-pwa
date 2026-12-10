"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { enablePush, getPushState, pushTurnedOff, syncPush } from "@/lib/push";
import { useI18n } from "@/lib/i18n";
import { IconBell } from "./Icons";
import { Sheet } from "./ui";

const LATER_KEY = "kbb-push-later";

/**
 * After login: alerts turn on by themselves if the phone already allowed them.
 * Otherwise a box asks once per visit (phones only allow alerts after one "Allow" tap).
 * People who turned alerts off are never asked again.
 */
export function NotifyPrompt() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      await syncPush(user.uid); // silent: already allowed → on
      const state = await getPushState();
      if (!alive) return;
      if (state === "off" && Notification.permission === "default" && !pushTurnedOff() && !sessionStorage.getItem(LATER_KEY)) {
        setTimeout(() => alive && setOpen(true), 1200);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  if (!user) return null;

  async function turnOn() {
    setBusy(true);
    try {
      await enablePush(user!.uid);
    } finally {
      setBusy(false);
      setOpen(false);
    }
  }

  function later() {
    sessionStorage.setItem(LATER_KEY, "1");
    setOpen(false);
  }

  return (
    <Sheet open={open} onClose={later} title={bn ? "ফোনে খবর পান" : "Get alerts"}>
      <div className="grid grid-cols-1 gap-4 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-blood-soft text-blood">
          <IconBell size={32} />
        </span>
        <p className="text-[15px] leading-relaxed">
          {bn
            ? "আপনার গ্রুপের রক্ত লাগলে সাথে সাথে ফোনে খবর পাবেন। চালু করতে নিচে চাপুন, তারপর ফোন জিজ্ঞেস করলে \"Allow\" দিন।"
            : "Get an alert right away when your blood group is needed. Tap below, then choose \"Allow\" when your phone asks."}
        </p>
        <button onClick={turnOn} disabled={busy} className="btn btn-primary py-3.5 text-[16px]">
          🔔 {bn ? "চালু করুন" : "Turn on"}
        </button>
        <button onClick={later} className="text-sm font-semibold text-muted">
          {bn ? "পরে" : "Later"}
        </button>
        <p className="text-xs text-muted">{bn ? "পরে চাইলে \"আমি\" পাতা থেকে বন্ধ করতে পারবেন।" : "You can turn it off later from the \"Me\" page."}</p>
      </div>
    </Sheet>
  );
}
