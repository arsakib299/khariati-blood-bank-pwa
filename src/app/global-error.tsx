"use client";

/** The whole app failed to start: plain page with a retry (no app styles needed) */
export default function GlobalError() {
  return (
    <html lang="bn" style={{ background: "#faf6f2", colorScheme: "light" }}>
      <body style={{ margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui, sans-serif", color: "#21171a", textAlign: "center", padding: 24 }}>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={96} height={96} style={{ borderRadius: "50%" }} />
          <h1 style={{ fontSize: 22, margin: "16px 0 8px" }}>অ্যাপ খুলতে সমস্যা হয়েছে</h1>
          <p style={{ color: "#6f6467", margin: "0 0 20px" }}>ইন্টারনেট দেখে আবার চেষ্টা করুন।</p>
          <button
            onClick={() => location.reload()}
            style={{ background: "#c1121f", color: "#fff", border: 0, borderRadius: 14, padding: "14px 28px", fontSize: 17, fontWeight: 700 }}
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      </body>
    </html>
  );
}
