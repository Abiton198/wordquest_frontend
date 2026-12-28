/**
 * WordQuest Firebase configuration and services.
 *
 * Firebase configuration values are loaded from Vite environment
 * variables. These browser configuration values are public; never
 * place Firebase service-account private keys in this file.
 */

import { initializeApp } from "firebase/app";

import {
  getAuth,
  GoogleAuthProvider,
} from "firebase/auth";

import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import {
  getAnalytics,
  isSupported,
} from "firebase/analytics";

/* ============================================================
   FIREBASE CONFIGURATION
   ============================================================ */

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

/* ============================================================
   INITIALIZE FIREBASE
   ============================================================ */

const app = initializeApp(firebaseConfig);

/** Firebase Authentication service. */
export const auth = getAuth(app);

/** Firestore service, retained for future WordQuest features. */
export const db = getFirestore(app);

/** Firebase Storage service, retained for future WordQuest features. */
export const storage = getStorage(app);

/* ============================================================
   GOOGLE AUTHENTICATION
   ============================================================ */

/**
 * Reusable Google provider for Firebase popup sign-in.
 *
 * Request the user's basic profile and email address.
 */
export const googleProvider = new GoogleAuthProvider();

googleProvider.addScope("email");
googleProvider.addScope("profile");
googleProvider.setCustomParameters({
  prompt: "select_account",
});

/* ============================================================
   FIREBASE ANALYTICS
   ============================================================ */

/**
 * Analytics is optional. Some browsers and privacy settings
 * do not support it, so initialization must never block the app.
 */
export let analytics: ReturnType<typeof getAnalytics> | null = null;

(async () => {
  try {
    if (await isSupported()) {
      analytics = getAnalytics(app);
    }
  } catch {
    console.info("Firebase Analytics is not supported here.");
  }
})();

export default app;
