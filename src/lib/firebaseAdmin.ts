import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let app: App | undefined;

function getApp(): App {
  if (app) return app;
  if (getApps().length) return (app = getApps()[0]);
  // Local emulator: no key needed
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    app = initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
    return app;
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT is not set");
  // Accept plain JSON or base64-encoded JSON
  const json = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  const sa = JSON.parse(json);
  app = initializeApp({ credential: cert(sa) });
  return app;
}

export const adminAuth = () => getAuth(getApp());
export const adminDb = () => getFirestore(getApp());
