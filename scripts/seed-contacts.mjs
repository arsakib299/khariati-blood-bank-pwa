// One-time: puts the blood bank's contact numbers into the database so admins can edit them.
// Local emulator:  FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node scripts/seed-contacts.mjs
// Live site:       node scripts/seed-contacts.mjs --prod   (uses the service-account file in .prod/)
// Safe to run again: it overwrites only its own "seed-*" entries.
import { readdirSync, readFileSync } from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const prod = process.argv.includes("--prod");
let app;
if (prod) {
  const f = readdirSync(".prod").find((x) => /adminsdk.*\.json$/.test(x));
  app = initializeApp({ credential: cert(JSON.parse(readFileSync(".prod/" + f, "utf8"))) });
} else {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Set FIRESTORE_EMULATOR_HOST or pass --prod");
  app = initializeApp({ projectId: "demo-khariati" });
}
const db = getFirestore(app);

const dir = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
const search = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

// [category, name, phone, area, whatsapp, mapUrl]
// Demo names and numbers: the real volunteers' contacts live only in the production database.
const rows = [
  ["blood", "ডেমো স্বেচ্ছাসেবক ১", "01700000001", "", true, ""],
  ["blood", "ডেমো স্বেচ্ছাসেবক ২", "01700000002", "", true, ""],
  ["oxygen", "ডেমো স্বেচ্ছাসেবক ৩", "01700000003", "", true, ""],
  ["grave", "ডেমো স্বেচ্ছাসেবক ২", "01700000002", "", true, ""],
  ["fire", "আশাশুনি ফায়ার সার্ভিস", "01901022798", "সবচেয়ে কাছের ফায়ার সার্ভিস", false, ""],
  ["ambulance", "ডেমো অ্যাম্বুলেন্স", "01700000010", "আশাশুনি", false, ""],
  ["ambulance", "ডেমো অ্যাম্বুলেন্স", "01700000011", "সাতক্ষীরা", false, ""],
  ["hospital", "আশাশুনি উপজেলা স্বাস্থ্য কমপ্লেক্স", "01701248602", "আশাশুনি, সাতক্ষীরা (সরকারি তথ্য)", false, search("Assasuni Upazila Health Complex")],
  ["hospital", "সাতক্ষীরা মেডিকেল কলেজ হাসপাতাল", "01701248109", "সাতক্ষীরা সদর (সরকারি তথ্য)", false, dir(22.6913558, 89.0452098)],
];

const batch = db.batch();
rows.forEach(([category, name, phone, area, whatsapp, mapUrl], i) => {
  batch.set(db.collection("contacts").doc(`seed-${String(i + 1).padStart(2, "0")}`), {
    category, name, phone, area, whatsapp, mapUrl, order: i + 1,
  });
});
await batch.commit();
console.log(`✓ ${rows.length} contacts saved to ${prod ? "the LIVE database" : "the local emulator"}`);
process.exit(0);
