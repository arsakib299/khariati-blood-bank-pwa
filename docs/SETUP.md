# 🩸 খরিয়াটি ব্লাড ব্যাংক | Khariati Blood Bank

Khariati (Dargahpur union, Assasuni, Satkhira) ar ashpasher elakar jonno blood donor app.
Phone-er browser theke "Add to Home Screen" korle normal app-er moto chole (PWA).

**Ja ja ache:** donor search (blood group, jela, upazila, union) · available/not available hishab (purush 90 din, mohila 120 din) ·
rokto chawar request + matching donor-der notification · **oxygen sheba** (shudhu ashpasher elaka) · **kobor khonon sheba** ·
ambulance/hospital number · Bangla/English · admin panel · phone ar PC duitatei chole.

---

## PC-te test kora (Firebase account chara)

```
npm install
npm run local
```
Tarpor browser-e **http://localhost:3000** kholo. Eta PC-te ekta nokol Firebase (emulator) chalay. Database khali thake — nije donor/request add kore test koro.
- **Admin hisebe login:** Profile → "Google দিয়ে চালিয়ে যান" → "Add new account" → email `admin@khariati.test` → Sign in
- **Shadharon user:** je kono 11 digit number + password diye account kholo
- **Data dekhte:** http://localhost:4000 (database-er bhitore ki ache)
- Bondho korte terminal-e `Ctrl+C`. Data `.emulator-data` folder-e save thake. Notun kore shuru korte oi folder delete koro.

(Firebase emulator chalate PC-te Java lage. Eta shudhu testing-er jonno, app-er code JavaScript.)

---

## Setup (ekbar korte hobe)

### 1. Firebase project
1. https://console.firebase.google.com e jao, tomar Gmail diye login koro, **Add project** chapo. Nam dao (jemon `khariati-blood-bank`). Google Analytics lagbe na.
2. Project-er bhitore **Web app (</>)** add koro. Nam dao, tarpor **Register** chapo. Je `firebaseConfig` dekhabe sheta lagbe (step 4).
3. **Build → Authentication → Get started**, tarpor **Sign-in method**-e giye:
   - **Google** → Enable → support email-e tomar Gmail → Save
   - **Email/Password** → Enable → Save (phone + password login eta diyei chole)
   - **Anonymous** → Enable → Save (oxygen/kobor-er khobor login chara pathanor jonno)
4. **Build → Firestore Database → Create database**. Location `asia-south1 (Mumbai)`, **production mode**.
5. Firestore-er **Rules** tab-e [`firestore.rules`](firestore.rules) file-er pura lekha paste koro.
   ⚠️ Paste korar age `YOUR_GMAIL@gmail.com` muchhe **tomar Gmail** boshao, tarpor **Publish** chapo.
6. **Project settings (⚙️) → Service accounts → Generate new private key**. Ekta JSON file download hobe. Eta **kauke dibe na**.

### 2. Notification key
Project folder-e terminal khule eta chalao:
```
npx web-push generate-vapid-keys
```
Public Key ar Private Key copy kore rakho.

### 3. `.env.local` file
[`.env.example`](.env.example) copy kore `.env.local` nam dao, tarpor sob ghor puron koro:
- `NEXT_PUBLIC_FIREBASE_*` → step 1.2-er config theke
- `NEXT_PUBLIC_SUPER_ADMIN_EMAIL` → tomar Gmail (rules-e jeta diyecho shetai)
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` → step 2 theke
- `VAPID_SUBJECT` → `mailto:tomar-gmail@gmail.com`
- `FIREBASE_SERVICE_ACCOUNT` → step 1.6-er JSON file-er pura lekha **ek line-e**

### 4. Nijer PC-te chalano
```
npm install
npm run dev
```
Browser-e http://localhost:3000 kholo. Google diye login korle tumi automatic **prodhan admin** hobe, uporer dane 🛡️ icon ashbe.

### 5. Vercel-e online kora (free)
1. Code GitHub-e push koro (private repo rakhai bhalo).
2. https://vercel.com e GitHub diye login koro, tarpor **Add New → Project** theke repo select koro.
3. **Environment Variables**-e `.env.local`-er sob line add koro, tarpor **Deploy** chapo.
4. Deploy hole je link pabe (jemon `khariati-blood-bank.vercel.app`) sheta Firebase-e add koro:
   **Authentication → Settings → Authorized domains → Add domain**.

### 6. iPhone-e Google login thik rakha (recommended)
iPhone Safari-te Google login thik moto chalate:
1. Vercel-e `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`-er value bodle tomar Vercel domain dao (jemon `khariati-blood-bank.vercel.app`), tarpor redeploy koro.
2. https://console.cloud.google.com e jao, tomar Firebase project select koro, tarpor **APIs & Services → Credentials → Web client (auto created by Google Service)**.
   **Authorized redirect URIs**-e add koro: `https://khariati-blood-bank.vercel.app/__/auth/handler`

---

## Kibhabe use korbe

| Ke | Ki korte pare |
|---|---|
| Je keu (login chara) | Donor khuja, number dekha, call/WhatsApp kora, request ar emergency number dekha |
| Login kora user | Nijer donor profile banano, "Aj rokto dilam" chapa, notification chalu kora, rokto chawar request dewa |
| Admin | Account chara donor add, je kono donor edit/delete, kono donor-er donation date dewa, emergency number add, notun admin banano |

- **Notun admin banano:** shei manush age app-e register korbe. Tarpor Admin → Admin tab-e tar number diye khuje "Admin banan" chapo.
- **Password bhule gele:** login page-e "পাসওয়ার্ড ভুলে গেছেন?" → number dile admin-er phone-e notification jay. Admin panel → "পাসওয়ার্ড" tab → oi number-e phone kore nishchit hoye "অনুমোদন" → user oi phone theke-i notun password dey (24 ghontar moddhe). Kono SMS khoroch nei.
- **Emergency-te login lage na:** "রক্ত চাই", oxygen ar kobor-er khobor login chara pathano jay (ek number theke 2 ghontay 3 bar-er beshi notification jabe na).
- **Oxygen / kobor khonon-er lok:** donor-ra registration-er shomoy "ar kon kaje sahajjo korte parben"-e tick dile list-e ashe ar notification pay. Account chara lok-der number admin "নাম্বার" tab-e "অক্সিজেন" ba "কবর খোঁড়া" type diye add korbe.
- **Notification:** shudhu jara app-e register kore notification chalu koreche tara pabe. iPhone-e age app-ta Home Screen-e add korte hobe.

## Elaka / hospital bodlano
Sob setting ekta file-e: [`src/config/site.ts`](src/config/site.ts)
- `priorityUpazilas`: home page-er "Amader elaka" list
- `popularHospitals`: request form-e je hospital-er suggestion ashe
- `oxygenVillages`: oxygen sheba-r prothom gram-er list. Pore admin panel-er "অক্সিজেন" tab theke gram jog/bad kora jay.
- `gapDays`: rokto dewar koto din por abar available dekhabe

Location data (sob jela, upazila, union) ache [`public/geo.json`](public/geo.json)-e.
Source: [bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode), kichu shongshodhon kora.
