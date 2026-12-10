"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "bn" | "en";

const dict = {
  // nav
  navHome: ["হোম", "Home"],
  navDonors: ["রক্তদাতা", "Donors"],
  navRequests: ["অনুরোধ", "Requests"],
  navRequestsLong: ["রক্তের অনুরোধ", "Blood requests"],
  navNeedBlood: ["রক্ত চাই", "Need blood"],
  navEmergency: ["সেবা", "Services"],
  navProfile: ["আমি", "Me"],
  navAdmin: ["অ্যাডমিন", "Admin"],

  // home
  heroTitle: ["এক ব্যাগ রক্ত, একটি জীবন", "One bag of blood, one life"],
  heroSub: [
    "খরিয়াটি ও আশেপাশের রক্তদাতাদের তালিকা। রক্ত লাগলে এখান থেকে খুঁজে সরাসরি ফোন করুন।",
    "Blood donors of Khariati and nearby areas. Find a donor and call them directly.",
  ],
  findDonor: ["রক্তদাতা খুঁজুন", "Find a donor"],
  needBlood: ["রক্ত চাই", "Need blood"],
  becomeDonor: ["রক্তদাতা হিসেবে নাম লেখান", "Join as a blood donor"],
  becomeDonorSub: ["২ মিনিট লাগবে। আপনার রক্তে বাঁচবে একটি জীবন।", "Takes 2 minutes. Your blood can save a life."],
  totalDonors: ["মোট রক্তদাতা", "Total donors"],
  availableNow: ["এখন দিতে পারবেন", "Can give now"],
  openRequests: ["এখন রক্ত লাগবে", "Need blood now"],
  pickGroup: ["কোন গ্রুপের রক্ত লাগবে?", "Which blood group do you need?"],
  ourArea: ["আমাদের এলাকা", "Our area"],
  ourServices: ["আমাদের অন্যান্য সেবা", "Our other services"],
  latestRequests: ["যাদের এখন রক্ত লাগবে", "People who need blood now"],
  seeAll: ["সব দেখুন", "See all"],
  noRequests: ["এখন কারো রক্তের দরকার নেই", "No one needs blood right now"],
  disclaimer: [
    "আমরা রক্ত বিক্রি করি না। রক্তদাতারা কোনো টাকা নেন না। কেউ টাকা চাইলে অ্যাডমিনকে জানান।",
    "We never sell blood. Donors do not take money. If anyone asks for money, tell an admin.",
  ],
  shareApp: ["অ্যাপটি অন্যদের পাঠান", "Share this app"],

  // install
  installTitle: ["ফোনে অ্যাপ হিসেবে রাখুন", "Add to your phone"],
  installSub: ["হোম স্ক্রিন থেকে এক চাপে খুলবে", "Opens with one tap from your home screen"],
  installBtn: ["রাখুন", "Add"],
  iosStep1: ["Safari-র নিচে Share বাটন চাপুন", "Tap the Share button at the bottom of Safari"],
  iosStep2: ["\"Add to Home Screen\" চাপুন", "Tap \"Add to Home Screen\""],
  iosStep3: ["উপরে ডানে \"Add\" চাপুন", "Tap \"Add\" at the top right"],
  close: ["বন্ধ", "Close"],

  // donors
  searchDonors: ["রক্তদাতা খুঁজুন", "Find a donor"],
  bloodGroup: ["রক্তের গ্রুপ", "Blood group"],
  all: ["সব", "All"],
  district: ["জেলা", "District"],
  upazila: ["উপজেলা", "Upazila"],
  union: ["ইউনিয়ন", "Union"],
  village: ["গ্রাম / পাড়া", "Village / Area"],
  anyDistrict: ["সব জেলা", "All districts"],
  anyUpazila: ["সব উপজেলা", "All upazilas"],
  anyUnion: ["সব ইউনিয়ন", "All unions"],
  select: ["বেছে নিন", "Choose"],
  onlyAvailable: ["শুধু যারা এখন দিতে পারবেন", "Only those who can give now"],
  results: ["জন রক্তদাতা পাওয়া গেছে", "donors found"],
  noDonors: ["এখানে কোনো রক্তদাতা পাওয়া যায়নি", "No donors found here"],
  available: ["দিতে পারবেন", "Can give"],
  notAvailable: ["এখন পারবেন না", "Not now"],
  availableFrom: ["আবার পারবেন", "Can give again"],
  lastDonated: ["শেষ রক্ত দিয়েছেন", "Last gave blood"],
  never: ["দেননি / জানা নেই", "Never / not known"],
  donations: ["বার দিয়েছেন", "times given"],
  call: ["ফোন করুন", "Call"],
  whatsapp: ["WhatsApp", "WhatsApp"],
  loading: ["একটু অপেক্ষা করুন…", "Please wait…"],
  daysLeft: ["দিন পরে পারবেন", "days to wait"],
  paused: ["এখন বিরতিতে", "On a break"],
  phoneSearch: ["মোবাইল নাম্বার দিয়ে খুঁজুন", "Search by mobile number"],

  // requests
  requests: ["যাদের রক্ত লাগবে", "People who need blood"],
  newRequest: ["রক্ত চাই", "Ask for blood"],
  postRequest: ["পোস্ট করুন", "Post"],
  patientName: ["রোগীর নাম (ইচ্ছা হলে)", "Patient name (optional)"],
  problem: ["কী হয়েছে (ইচ্ছা হলে)", "What happened (optional)"],
  bags: ["কত ব্যাগ লাগবে", "How many bags"],
  bagsUnit: ["ব্যাগ", "bag(s)"],
  hospital: ["কোন হাসপাতালে", "Which hospital"],
  needDate: ["কবে লাগবে", "When needed"],
  contactPhone: ["ফোন নাম্বার", "Phone number"],
  note: ["আরও কিছু বলার থাকলে", "Anything else"],
  today: ["আজ", "Today"],
  urgent: ["জরুরি", "Urgent"],
  done: ["রক্ত পাওয়া গেছে", "Blood found"],
  markDone: ["পাওয়া গেছে ✓", "Found ✓"],
  share: ["শেয়ার", "Share"],
  delete: ["মুছুন", "Delete"],
  confirmDelete: ["সত্যিই মুছে ফেলবেন?", "Delete this?"],
  loginToPost: ["রক্ত চাইতে আগে মোবাইল নাম্বার দিয়ে ঢুকুন", "Log in with your mobile number to ask for blood"],
  notifiedDonors: ["জন রক্তদাতাকে ফোনে খবর দেওয়া হয়েছে", "donors were alerted on their phone"],
  requestPosted: ["পোস্ট হয়েছে", "Posted"],
  showDone: ["আগের (শেষ হওয়া) পোস্ট", "Earlier (finished) posts"],
  matchingDonors: ["এই গ্রুপের রক্তদাতা দেখুন", "See donors of this group"],

  // services / emergency
  emergency: ["সেবা ও জরুরি নাম্বার", "Services & emergency numbers"],
  national: ["সরকারি জরুরি নাম্বার", "Government emergency numbers"],
  localNumbers: ["এলাকার জরুরি নাম্বার", "Local emergency numbers"],
  ambulance: ["অ্যাম্বুলেন্স", "Ambulance"],
  bloodTeam: ["জরুরি রক্ত", "Emergency blood"],
  hospitalCat: ["হাসপাতাল / ক্লিনিক", "Hospital / Clinic"],
  oxygen: ["অক্সিজেন", "Oxygen"],
  grave: ["কবর খোঁড়া", "Grave digging"],
  fire: ["ফায়ার সার্ভিস", "Fire service"],
  police: ["পুলিশ", "Police"],
  other: ["অন্যান্য", "Other"],
  map: ["ম্যাপ", "Map"],
  noContacts: ["এখনো কোনো নাম্বার যোগ করা হয়নি", "No numbers added yet"],
  oxygenTitle: ["অক্সিজেন সেবা", "Oxygen service"],
  oxygenSub: [
    "রোগীর শ্বাসকষ্ট হলে আমরা বাড়িতে অক্সিজেন সিলিন্ডার পৌঁছে দিই। সিলিন্ডার বহন করতে হয়, তাই শুধু আমাদের আশেপাশের এলাকায়।",
    "If a patient has trouble breathing, we bring an oxygen cylinder to the home. Cylinders must be carried, so only in our nearby area.",
  ],
  graveTitle: ["কবর খোঁড়ার সেবা", "Grave digging service"],
  graveSub: [
    "কেউ মারা গেলে কবর খোঁড়ার জন্য আমাদের লোক আছে। ফোন করুন অথবা খবর পাঠান।",
    "When someone passes away, our volunteers can dig the grave. Call them or send a request.",
  ],
  serviceArea: ["সেবার এলাকা", "Service area"],
  askService: ["খবর পাঠান", "Send request"],
  ourPeople: ["আমাদের লোক", "Our volunteers"],
  noPeople: ["এখনো কেউ যোগ হননি", "No one has joined yet"],
  deceasedName: ["মৃত ব্যক্তির নাম (ইচ্ছা হলে)", "Name of the deceased (optional)"],
  place: ["ঠিকানা (গ্রাম, বাড়ি)", "Address (village, house)"],
  requestSent: ["খবর পাঠানো হয়েছে", "Request sent"],
  peopleNotified: ["জনকে ফোনে খবর দেওয়া হয়েছে", "people were alerted on their phone"],
  serviceOpen: ["এখন যাদের দরকার", "Needed now"],
  serviceDone: ["সম্পন্ন", "Done"],
  markServiceDone: ["কাজ শেষ ✓", "Done ✓"],
  loginToAsk: ["খবর পাঠাতে আগে মোবাইল নাম্বার দিয়ে ঢুকুন", "Log in with your mobile number to send a request"],
  oxygenOnlyHere: ["অক্সিজেন শুধু এই গ্রামগুলোতে দেওয়া হয়", "Oxygen is only given in these villages"],

  // auth / profile
  login: ["ঢুকুন", "Log in"],
  logout: ["বের হন", "Log out"],
  loginTitle: ["অ্যাপে ঢুকুন", "Log in"],
  loginSub: ["মোবাইল নাম্বার আর পাসওয়ার্ড দিন", "Enter your mobile number and password"],
  registerTitle: ["রক্তদাতা হিসেবে নাম লেখান", "Register as a blood donor"],
  registerSub: ["নিচের তথ্যগুলো দিন। আপনার নাম্বার দেখে মানুষ রক্তের জন্য ফোন করবে।", "Fill in your details. People will call your number when they need blood."],
  tabRegister: ["নতুন রক্তদাতা", "New donor"],
  tabLogin: ["আগে নাম লিখেছি", "I already joined"],
  google: ["Google দিয়ে ঢুকুন", "Continue with Google"],
  or: ["অথবা", "or"],
  phone: ["মোবাইল নাম্বার", "Mobile number"],
  password: ["পাসওয়ার্ড", "Password"],
  passwordHint: ["কমপক্ষে ৬টি অক্ষর বা সংখ্যা। মনে রাখবেন।", "At least 6 letters or numbers. Remember it."],
  loginBtn: ["ঢুকুন", "Log in"],
  registerBtn: ["নাম লেখান", "Register"],
  quickAccount: ["শুধু নাম্বার দিয়ে অ্যাকাউন্ট খুলুন", "Create an account with just your number"],
  haveAccount: ["আগে অ্যাকাউন্ট আছে? ঢুকুন", "Have an account? Log in"],
  noAccount: ["অ্যাকাউন্ট নেই? নতুন খুলুন", "No account? Create one"],
  wantDonate: ["রক্ত দিতে চান? এখানে নাম লেখান →", "Want to give blood? Register here →"],
  forgotHint: ["পাসওয়ার্ড ভুলে গেলে অ্যাডমিনকে ফোন করুন।", "Forgot your password? Call an admin."],
  forgotLink: ["পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?"],
  myProfile: ["আমার তথ্য", "My details"],
  createProfile: ["রক্তদাতা হিসেবে নাম লেখান", "Register as a blood donor"],
  name: ["পুরো নাম", "Full name"],
  gender: ["আপনি", "You are"],
  male: ["পুরুষ", "Male"],
  female: ["মহিলা", "Female"],
  lastDonationQ: ["শেষ কবে রক্ত দিয়েছেন? (মনে না থাকলে খালি রাখুন)", "When did you last give blood? (leave empty if never)"],
  canHelp: ["আর কোনো কাজে সাহায্য করতে পারবেন? (ইচ্ছা হলে)", "Can you help with anything else? (optional)"],
  helpOxygen: ["রোগীর বাড়িতে অক্সিজেন সিলিন্ডার পৌঁছে দিতে পারব", "I can carry oxygen cylinders to patients"],
  helpGrave: ["কবর খুঁড়তে সাহায্য করতে পারব", "I can help dig graves"],
  save: ["সেভ করুন", "Save"],
  saved: ["সেভ হয়েছে ✓", "Saved ✓"],
  donatedToday: ["আজ রক্ত দিয়েছি 🩸", "I gave blood today 🩸"],
  donatedOn: ["অন্য দিন দিয়েছি", "I gave on another day"],
  donatedThanks: ["ধন্যবাদ! আপনি একটি জীবন বাঁচাতে সাহায্য করলেন ❤️", "Thank you! You helped save a life ❤️"],
  pause: ["কিছুদিন রক্ত দিতে পারব না (অসুস্থ / বাইরে)", "I can't give for a while (sick / away)"],
  unpause: ["আবার রক্ত দিতে পারব", "I can give again"],
  notifTitle: ["ফোনে খবর পান", "Get alerts"],
  notifSub: ["কারো রক্ত বা সাহায্য লাগলে ফোনে সাথে সাথে খবর পাবেন।", "Get an alert on your phone when someone needs your help."],
  notifOn: ["চালু করুন", "Turn on"],
  notifEnabled: ["চালু আছে ✓", "Turned on ✓"],
  notifBlocked: ["খবর পাওয়া বন্ধ করা আছে। ফোনের ব্রাউজার সেটিং থেকে চালু করুন।", "Alerts are blocked. Turn them on in your browser settings."],
  notifIos: [
    "iPhone-এ খবর পেতে আগে অ্যাপটি হোম স্ক্রিনে রাখুন, তারপর সেখান থেকে খুলুন।",
    "On iPhone, first add the app to your home screen and open it from there.",
  ],
  notifUnsupported: ["এই ব্রাউজারে খবর পাওয়া যায় না", "This browser can't receive alerts"],
  required: ["এটি দিতে হবে", "This is required"],
  invalidPhone: ["সঠিক ১১ সংখ্যার মোবাইল নাম্বার দিন (01XXXXXXXXX)", "Enter a correct 11-digit mobile number (01XXXXXXXXX)"],
  somethingWrong: ["সমস্যা হয়েছে। আবার চেষ্টা করুন।", "Something went wrong. Please try again."],
  wrongPassword: ["নাম্বার বা পাসওয়ার্ড ভুল", "Wrong number or password"],
  alreadyRegistered: ["এই নাম্বারে আগেই অ্যাকাউন্ট আছে। \"আগে নাম লিখেছি\" চেপে ঢুকুন।", "This number already has an account. Please log in."],
  weakPassword: ["পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন", "Password must be at least 6 characters"],
  loginFirst: ["আগে অ্যাপে ঢুকুন", "Please log in first"],
  welcome: ["স্বাগতম", "Welcome"],
  completeProfile: ["আপনার তথ্য দিন", "Add your details"],

  // admin
  adminPanel: ["অ্যাডমিন প্যানেল", "Admin panel"],
  addDonor: ["নতুন রক্তদাতা যোগ করুন", "Add a donor"],
  editDonor: ["রক্তদাতার তথ্য বদলান", "Edit donor"],
  edit: ["বদলান", "Edit"],
  cancel: ["বাতিল", "Cancel"],
  admins: ["অ্যাডমিন", "Admins"],
  addAdmin: ["অ্যাডমিন বানান", "Make admin"],
  removeAdmin: ["অ্যাডমিন থেকে বাদ দিন", "Remove admin"],
  adminHint: [
    "যাকে অ্যাডমিন বানাবেন তাকে আগে অ্যাপে নাম লেখাতে হবে। তার মোবাইল নাম্বার দিয়ে খুঁজুন।",
    "The person must register in the app first. Find them by mobile number.",
  ],
  contacts: ["নাম্বার", "Numbers"],
  addContact: ["নাম্বার যোগ করুন", "Add a number"],
  category: ["কিসের নাম্বার", "Type"],
  area: ["এলাকা", "Area"],
  mapLink: ["Google Map লিংক (ইচ্ছা হলে)", "Google Maps link (optional)"],
  noAccountDonor: ["অ্যাকাউন্ট নেই (অ্যাডমিন যোগ করেছেন)", "No account (added by admin)"],
  duplicatePhone: ["একই নাম্বারে একাধিক রক্তদাতা!", "Same number used by more than one donor!"],
  notAdmin: ["এই পাতা শুধু অ্যাডমিনদের জন্য", "This page is for admins only"],
  superAdmin: ["প্রধান অ্যাডমিন", "Main admin"],
  setupNeeded: [
    "অ্যাপ এখনো Firebase-এর সাথে যুক্ত হয়নি। README.md ফাইলের ধাপগুলো দেখুন।",
    "The app is not connected to Firebase yet. See the steps in README.md.",
  ],
} as const;

export type TKey = keyof typeof dict;

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: TKey) => string };

const I18nContext = createContext<Ctx>({ lang: "bn", setLang: () => {}, t: (k) => dict[k][0] });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("bn");

  useEffect(() => {
    // The app always opens in Bangla; English stays only for this visit
    const saved = sessionStorage.getItem("lang");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read saved preference after hydration
    if (saved === "en" || saved === "bn") setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    sessionStorage.setItem("lang", l);
  }, []);

  const t = useCallback((k: TKey) => dict[k][lang === "bn" ? 0 : 1], [lang]);

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export function num(n: number | string, lang: Lang) {
  const s = String(n);
  return lang === "bn" ? s.replace(/\d/g, (d) => BN_DIGITS[+d]) : s;
}

export function fmtDate(iso: string | null | undefined, lang: Lang) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
