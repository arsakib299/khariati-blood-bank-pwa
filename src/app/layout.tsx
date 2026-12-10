import type { Metadata, Viewport } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";
import { SITE } from "@/config/site";
import { Providers } from "@/components/Providers";
import { AppShell } from "@/components/AppShell";

const hind = Hind_Siliguri({
  variable: "--font-hind",
  subsets: ["bengali", "latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: `${SITE.nameBn} | ${SITE.nameEn}`, template: `%s | ${SITE.nameBn}` },
  description: "খরিয়াটি, আশাশুনি, সাতক্ষীরা ও খুলনার স্বেচ্ছাসেবী রক্তদাতা নেটওয়ার্ক। Find blood donors near Khariati.",
  applicationName: SITE.nameEn,
  appleWebApp: { capable: true, title: SITE.shortBn, statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#c1121f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
};

// Runs before the app's own code: if a file of an older/newer version fails to load
// (e.g. the app was open while a new version went live), reload once instead of a blank screen.
const RECOVER = `(function(){var K="kbb-reloaded";function again(){try{var t=+sessionStorage.getItem(K)||0;if(Date.now()-t<30000)return;sessionStorage.setItem(K,String(Date.now()));}catch(e){}location.reload();}
window.addEventListener("error",function(e){var el=e.target;if(el&&(el.tagName==="SCRIPT"||el.tagName==="LINK")&&String(el.src||el.href||"").indexOf("/_next/")>-1)again();},true);
window.addEventListener("unhandledrejection",function(e){var m=String(e.reason&&(e.reason.name+" "+e.reason.message)||"");if(/ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(m))again();});})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bn" className={`${hind.variable} h-full antialiased`} style={{ background: "#faf6f2", colorScheme: "light" }}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: RECOVER }} />
        {/* open the database connection while the app's files are still downloading */}
        <link rel="preconnect" href="https://firestore.googleapis.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full" style={{ background: "#faf6f2", color: "#21171a" }}>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
