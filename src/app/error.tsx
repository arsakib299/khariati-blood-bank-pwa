"use client";

import { useEffect } from "react";

/** Any page crash: friendly message + try again (never a blank screen) */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="card mx-auto grid max-w-md gap-3 p-6 text-center">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-blood-soft text-3xl">⚠️</div>
      <h1 className="text-xl font-bold">পেজটি খুলতে সমস্যা হয়েছে</h1>
      <p className="text-muted">ইন্টারনেট দুর্বল হতে পারে। আবার চেষ্টা করুন।</p>
      <button
        onClick={() => {
          reset();
          location.reload();
        }}
        className="btn btn-primary py-3"
      >
        ↻ আবার চেষ্টা করুন
      </button>
      {/* full page load on purpose: starts the app fresh */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="btn btn-outline py-3">
        হোমে যান
      </a>
    </div>
  );
}
