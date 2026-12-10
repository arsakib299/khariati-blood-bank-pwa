<div align="center">

<img src="public/logo.png" alt="Khariati Blood Bank logo" width="96" />

# Khariati Blood Bank

**A free, installable web app that connects blood donors with patients in a rural Bangladeshi community.**

[**Live app**](https://khariati-blood-bank.vercel.app) · [Setup guide (Bangla)](docs/SETUP.md)

![Next.js](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-dd2c00?logo=firebase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06b6d4?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5a0fc8?logo=pwa&logoColor=white)

</div>

<p align="center">
  <img src="docs/screenshots/home.png" width="200" alt="Home" />
  <img src="docs/screenshots/donors.png" width="200" alt="Donor search" />
  <img src="docs/screenshots/requests.png" width="200" alt="Blood requests" />
  <img src="docs/screenshots/thanks-card.png" width="200" alt="Thank-you card" />
</p>

## The problem

In Khariati (Assasuni, Satkhira) finding blood in an emergency meant calling around from paper lists and Facebook posts. Nobody knew who had donated recently, who was eligible again, or who was even reachable.

This app replaces that with one place where donors register once, patients post a request, and the right donors are alerted on their phones within seconds. It is used by the village blood bank, runs entirely on free tiers, and costs nothing for anyone to use.

## Features

**For patients and families**
- Post a blood request (group, bags, hospital, date). Matching donors in the area get a push notification.
- Not found yet? Re-alert donors from "My requests" (at most every 3 hours, up to 3 times, enforced on the server).
- Live request board with bags found so far, call and WhatsApp buttons, and the hospital on a map.
- Oxygen cylinder and grave-digging volunteer services, plus ambulance, fire service and hospital numbers.

**For donors**
- Sign up with a phone number and password, or with Google.
- Automatic eligibility: 90 days for men and 120 days for women after a donation; the app shows the next possible date.
- One-tap "I donated today", pause/resume availability, donation count.
- A shareable thank-you card (name, group, total donations, date, optional photo, QR code to the app), drawn in the browser so the photo never leaves the phone.

  <img src="docs/screenshots/thanks-card-full.jpg" width="320" alt="Thank-you card" />

**For admins**
- Manage donors, requests, volunteers and emergency numbers. A number that belongs to a registered account always shows that account's name, so one number never appears under two names.
- Choose which areas the oxygen and grave services cover, show or hide the top-donor board, turn on maintenance mode.
- Create thank-you cards for anyone.

**App quality**
- Installable PWA ("Add to Home Screen") that works on Android and iPhone, with web push on both.
- Fully bilingual (Bangla by default, English), mobile first, large tap targets for first-time smartphone users.
- Pull to refresh, quiet update detection (a new version loads on the next tap, never mid-task), and a recovery path if a deploy changes files while the app is open.

## Tech stack

| Area | Choice |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Auth | Firebase Authentication: Google, phone + password, anonymous for quick service requests |
| Database | Cloud Firestore with security rules that enforce roles and ownership |
| Server | Next.js API routes with `firebase-admin` (notifications, re-alerts, version check) |
| Notifications | Web Push (VAPID) through a small service worker |
| Maps | Leaflet with OpenStreetMap |
| Other | `qrcode` + Canvas for the thank-you card, `sharp` for icons |
| Hosting | Vercel (free tier), deploys on every push |

## Engineering notes

A few problems that took real debugging, worth reading if you build a PWA:

- **Black screen on iPhone home-screen apps.** iOS standalone mode could hang on navigations handled by the service worker, and lost its IndexedDB connection after the app went to the background. The fix was a push-only service worker (no fetch handler, old caches removed on activate) and storing the auth session in `localStorage` with IndexedDB as a fallback.
- **Google sign-in from the home screen.** A popup cannot report back to an iOS standalone app, so the app detects standalone mode and uses the redirect flow instead, waiting for the redirect result before showing the page.
- **Updates without interrupting users.** The app polls a tiny `/api/version` endpoint. When a new build is live, the next link tap does a full page load instead of a client-side navigation, so users never see a reload while they type.
- **Fair re-alerts.** Resending a request's notifications is checked inside a Firestore transaction on the server (open request, date not passed, under 3 resends, at least 3 hours since the last one), so it cannot be abused from the client.

## Project structure

```
src/
  app/            pages (home, donors, requests, services, profile, card, admin) and API routes
  components/     UI, forms, map, contact rows, update watcher, pull to refresh
  lib/            Firebase setup, data access, auth, i18n, thank-you card renderer
  config/         site settings (name, areas, support contact)
public/           icons, logo, service worker, Bangladesh location data
firestore.rules   database security rules
scripts/          local emulator runner, icon generator, demo contact seed
```

## Run it locally

No Firebase account is needed; the app runs against the Firebase emulator.

```bash
npm install
npm run local        # starts the Firebase emulator and the Next.js dev server
```

Open http://localhost:3000. Requires Node.js 20+ and Java (for the emulator). To deploy your own copy, follow the [setup guide](docs/SETUP.md).

## Author

**Md Asfikur Rahman Sakib**: design, development and maintenance.

The data in this repository is demo data. Real donor and volunteer contacts live only in the production database.

## License

[MIT](LICENSE)
