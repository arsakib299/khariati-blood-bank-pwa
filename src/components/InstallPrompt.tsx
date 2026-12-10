"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { isStandalone } from "@/lib/push";
import { IconDownload, IconIosShare, IconX, Logo } from "./Icons";
import { Sheet } from "./ui";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Chrome's install event can fire before React mounts — keep it here
let savedPrompt: BIPEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    savedPrompt = e as BIPEvent;
  });
}

function inAppBrowser() {
  return /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger/i.test(navigator.userAgent);
}

function Step({ n, icon, children }: { n: number; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blood text-sm font-bold text-white">{n}</span>
      <span className="flex-1 text-[15px] font-medium leading-snug">{children}</span>
      <span className="grid h-11 min-w-11 shrink-0 place-items-center rounded-xl bg-paper px-2 text-blood">{icon}</span>
    </li>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="flex items-center gap-2 text-[17px] font-bold">{children}</h3>;
}

/** "Add to phone" card + guide. Android first (one tap where Chrome allows), then iPhone steps. */
export function InstallPrompt({ variant = "card" }: { variant?: "card" | "button" }) {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [installed, setInstalled] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [showAndroidSteps, setShowAndroidSteps] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- browser-only detection */
    setInstalled(isStandalone());
    setHidden(Boolean(sessionStorage.getItem("install-dismissed")));
    setInApp(inAppBrowser());
    setEvt(savedPrompt);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onPrompt = (e: Event) => {
      e.preventDefault();
      savedPrompt = e as BIPEvent;
      setEvt(savedPrompt);
    };
    const onInstalled = () => {
      setInstalled(true);
      setOpen(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  /** Android button: installs straight away when Chrome allows it, otherwise shows the steps */
  async function androidInstall() {
    if (evt && !inApp) {
      await evt.prompt();
      const choice = await evt.userChoice;
      savedPrompt = null;
      setEvt(null);
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setOpen(false);
      }
      return;
    }
    setShowAndroidSteps(true);
  }

  const sheet = (
    <Sheet open={open} onClose={() => setOpen(false)} title={bn ? "ফোনে অ্যাপ হিসেবে রাখুন" : "Add the app to your phone"}>
      <div className="grid grid-cols-1 gap-5">
        {inApp && (
          <div className="rounded-xl border border-wait/30 bg-wait-soft p-3 text-[14px] text-wait">
            ⚠️{" "}
            {bn
              ? "আপনি Facebook/Messenger-এর ভেতর থেকে খুলেছেন। উপরের ⋮ বা ••• চেপে \"Open in Chrome\" (Android) বা \"Open in Safari\" (iPhone) চাপুন।"
              : "You opened this inside Facebook/Messenger. Tap ⋮ or ••• and choose \"Open in Chrome\" (Android) or \"Open in Safari\" (iPhone)."}
          </div>
        )}

        {/* ---------- Android (always first) ---------- */}
        <section className="grid grid-cols-1 gap-3 rounded-2xl border border-blood/15 bg-blood-soft/40 p-4">
          <SectionTitle>📱 Android</SectionTitle>
          <button onClick={androidInstall} className="btn btn-primary py-4 text-[17px]">
            <IconDownload size={22} /> {bn ? "এখানে চাপ দিন" : "Tap here"}
          </button>
          <p className="text-center text-[13px] text-muted">
            {bn ? "চাপ দিলেই অ্যাপটি হোম স্ক্রিনে যোগ হয়ে যাবে" : "One tap and the app is added to your home screen"}
          </p>
          {showAndroidSteps && (
            <>
              <p className="rounded-xl bg-white p-3 text-[13.5px] text-muted">
                {bn
                  ? "আপনার ব্রাউজারে এক চাপে যোগ করা যাচ্ছে না। Chrome ব্রাউজারে এভাবে করুন:"
                  : "One-tap install isn't available in this browser. In Chrome, do this:"}
              </p>
              <ol className="grid grid-cols-1 gap-2">
                <Step n={1} icon={<span className="text-2xl font-bold leading-none">⋮</span>}>
                  {bn ? "উপরে ডান কোণে তিন ফোঁটা (⋮) চাপুন" : "Tap the three dots (⋮) at the top right"}
                </Step>
                <Step n={2} icon={<IconDownload size={20} />}>
                  {bn ? "\"Add to Home screen\" অথবা \"Install app\" চাপুন" : "Tap \"Add to Home screen\" or \"Install app\""}
                </Step>
                <Step n={3} icon={<span className="text-sm font-bold">Install</span>}>
                  {bn ? "\"Install\" বা \"Add\" চাপুন" : "Tap \"Install\" or \"Add\""}
                </Step>
              </ol>
            </>
          )}
        </section>

        {/* ---------- iPhone ---------- */}
        <section className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white/60 p-4">
          <SectionTitle>🍎 iPhone</SectionTitle>
          <p className="text-[13.5px] text-muted">
            {bn ? "Safari ব্রাউজারে এই পাতা খুলে ৩টি ধাপ করুন:" : "Open this page in Safari and do 3 steps:"}
          </p>
          <ol className="grid grid-cols-1 gap-2">
            <Step n={1} icon={<IconIosShare size={22} />}>
              {bn ? "নিচের মাঝখানে Share বাটন (□↑) চাপুন" : "Tap the Share button (□↑) at the bottom"}
            </Step>
            <Step n={2} icon={<span className="text-xl font-bold">＋</span>}>
              {bn ? "একটু নিচে নেমে \"Add to Home Screen\" চাপুন" : "Scroll down and tap \"Add to Home Screen\""}
            </Step>
            <Step n={3} icon={<span className="text-sm font-bold">Add</span>}>
              {bn ? "উপরে ডানে \"Add\" চাপুন। হোম স্ক্রিনে অ্যাপ চলে আসবে" : "Tap \"Add\" at the top right. The app appears on your home screen"}
            </Step>
          </ol>
        </section>
      </div>
    </Sheet>
  );

  const openGuide = () => {
    setShowAndroidSteps(false);
    setOpen(true);
  };

  if (variant === "button") {
    return (
      <>
        <button onClick={openGuide} className="btn btn-outline py-3 md:px-6">
          📲 {bn ? "অ্যাপ হিসেবে রাখুন" : "Add as app"}
        </button>
        {sheet}
      </>
    );
  }

  if (hidden) return sheet;

  return (
    <>
      <div className="card flex items-center gap-3 border-blood/20 bg-gradient-to-r from-white to-blood-soft p-3">
        <Logo size={44} />
        <div className="min-w-0 flex-1">
          <div className="font-bold leading-tight">{bn ? "ফোনে অ্যাপ হিসেবে রাখুন" : "Add to your phone"}</div>
          <div className="text-xs text-muted">
            {bn ? "Android: এক চাপে · iPhone: ৩টি সহজ ধাপ" : "Android: one tap · iPhone: 3 easy steps"}
          </div>
        </div>
        <button onClick={openGuide} className="btn btn-primary shrink-0 px-3 py-2 text-sm">
          <IconDownload size={16} /> {bn ? "রাখুন" : "Add"}
        </button>
        <button
          onClick={() => {
            sessionStorage.setItem("install-dismissed", "1");
            setHidden(true);
          }}
          className="shrink-0 text-muted"
          aria-label={bn ? "বন্ধ" : "Close"}
        >
          <IconX size={18} />
        </button>
      </div>
      {sheet}
    </>
  );
}
