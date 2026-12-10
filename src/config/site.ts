// ============================================================
//  KHARIATI BLOOD BANK — main settings
//  Change your area, hospitals and other settings here.
//  (IDs come from public/geo.json)
// ============================================================

export const SITE = {
  nameBn: "খরিয়াটি ব্লাড ব্যাংক",
  nameEn: "Khariati Blood Bank",
  shortBn: "খরিয়াটি ব্লাড",
  shortEn: "Khariati Blood",
  taglineBn: "রক্ত দিন, জীবন বাঁচান",
  taglineEn: "Give blood, save lives",

  // Home village: Khariati, Dargahpur union, Assasuni upazila, Satkhira
  home: {
    villageBn: "খরিয়াটি",
    villageEn: "Khariati",
    district: 21, // Satkhira
    upazila: 179, // Assasuni
    union: 1609, // Dargahpur
    // Map starts here: Khariati Secondary School
    lat: 22.6184631,
    lng: 89.243494,
  },

  // These districts always appear first in lists
  priorityDistricts: [21, 27], // Satkhira, Khulna

  // "Our area": upazilas shown on the home page and at the top of lists
  priorityUpazilas: [
    179, // Assasuni
    184, // Tala
    182, // Satkhira Sadar
    180, // Debhata
    185, // Kaliganj
    183, // Shyamnagar
    181, // Kalaroa
    206, // Paikgachha (Khulna)
    214, // Koyra (Khulna)
    211, // Dumuria (Khulna)
    9001, // Khulna City Corporation
  ],

  // Places where blood is often needed — suggestions in the request form.
  // lat/lng only where the location was checked on OpenStreetMap.
  popularHospitals: [
    { bn: "আশাশুনি উপজেলা স্বাস্থ্য কমপ্লেক্স", en: "Assasuni Upazila Health Complex", district: 21 },
    { bn: "সাতক্ষীরা মেডিকেল কলেজ হাসপাতাল", en: "Satkhira Medical College Hospital", district: 21, lat: 22.6913558, lng: 89.0452098 },
    { bn: "সাতক্ষীরা সদর হাসপাতাল", en: "Satkhira Sadar Hospital", district: 21 },
    { bn: "তালা উপজেলা স্বাস্থ্য কমপ্লেক্স", en: "Tala Upazila Health Complex", district: 21, lat: 22.752423, lng: 89.259127 },
    { bn: "পাইকগাছা উপজেলা স্বাস্থ্য কমপ্লেক্স", en: "Paikgachha Upazila Health Complex", district: 27, lat: 22.594345, lng: 89.318243 },
    { bn: "খুলনা মেডিকেল কলেজ হাসপাতাল", en: "Khulna Medical College Hospital", district: 27 },
  ] as { bn: string; en: string; district: number; lat?: number; lng?: number }[],


  // Oxygen service: the cylinder has to be carried, so only these villages get it.
  // This is only the starting list — admins can add/remove villages from the Admin panel.
  oxygenVillages: [
    { bn: "খরিয়াটি", en: "Khariati" },
  ],

  // After donating, the donor is available again after this many days
  gapDays: { male: 90, female: 120 },

  // ============================================================
  //  KHARIATI BLOOD BANK — our own contact people (all have WhatsApp)
  //  Names and numbers exactly as given by the organisers.
  // ============================================================
  team: {
    // Help with using the app
    appSupport: { name: "Md Asfikur Rahman Sakib", phone: "01601845299", whatsapp: true, photo: "/team/sakib.jpg" },
  },
  // Emergency blood / oxygen / grave / ambulance / fire / hospital numbers live in the database:
  // admins add and remove them in Admin > Numbers (first copy: scripts/seed-contacts.mjs).


  // National numbers (always shown)
  nationalNumbers: [
    { bn: "জাতীয় জরুরি সেবা (পুলিশ, ফায়ার, অ্যাম্বুলেন্স)", en: "National Emergency (Police, Fire, Ambulance)", phone: "999" },
    { bn: "স্বাস্থ্য বাতায়ন (ডাক্তারের পরামর্শ)", en: "Shastho Batayon (health advice)", phone: "16263" },
    { bn: "জাতীয় তথ্য সেবা", en: "National Information Service", phone: "333" },
  ],
} as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];
