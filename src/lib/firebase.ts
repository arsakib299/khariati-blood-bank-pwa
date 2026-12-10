"use client";

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore/lite";

/**
 * Google login runs through our own site (/__/auth/* is forwarded to Firebase in next.config.ts).
 * iPhone Safari blocks the login if it happens on another domain (firebaseapp.com).
 */
function authDomain() {
  if (typeof window === "undefined") return process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const h = window.location.hostname;
  const local = h === "localhost" || h === "127.0.0.1" || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(h);
  return local ? process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN : window.location.host;
}

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: authDomain(),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseReady = Boolean(config.apiKey && config.projectId);

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;

function ensure() {
  if (!firebaseReady) throw new Error("Firebase is not configured (.env.local)");
  if (!app) {
    app = getApps()[0] ?? initializeApp(config);
    // No popup/redirect helper here: Google's login files load only when someone taps "Google" (faster start on phones)
    // Login is kept in localStorage first: on iPhone, IndexedDB loses its connection after the app
    // was in the background, which froze the app. Logins saved earlier in IndexedDB move over by themselves.
    auth = initializeAuth(app, { persistence: [browserLocalPersistence, indexedDBLocalPersistence] });
    db = getFirestore(app);
    // Local testing with the Firebase emulator (npm run emulators)
    if (process.env.NEXT_PUBLIC_USE_EMULATOR === "1") {
      const host = typeof location !== "undefined" ? location.hostname : "127.0.0.1";
      connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
      connectFirestoreEmulator(db, host, 8085);
    }
  }
}

export function getDb(): Firestore {
  ensure();
  return db!;
}

export function getFbAuth(): Auth {
  ensure();
  return auth!;
}

export const SUPER_ADMIN_EMAIL = (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || "").toLowerCase();
