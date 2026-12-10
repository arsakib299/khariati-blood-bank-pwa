import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${SITE.nameBn} | ${SITE.nameEn}`,
    short_name: SITE.shortBn,
    description: `${SITE.taglineBn}. খরিয়াটি, আশাশুনি, সাতক্ষীরা ও খুলনার স্বেচ্ছাসেবী রক্তদাতা নেটওয়ার্ক।`,
    lang: "bn",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#c1121f",
    categories: ["health", "medical", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "ডোনার খুঁজুন", url: "/donors", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "রক্ত চাই", url: "/requests/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
