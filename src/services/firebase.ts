/**
 * Firebase setup (bonus task). The keys come from the .env file (see .env.example).
 * If the keys are missing, `db` is null and the app keeps history on the device only.
 */
import { getApps, initializeApp } from 'firebase/app';
import { initializeFirestore, type Firestore } from 'firebase/firestore';

// Expo only inlines EXPO_PUBLIC_* variables when they are written out in full like this.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

function createDb(): Firestore | null {
  if (!isFirebaseConfigured) return null;
  try {
    const app = getApps()[0] ?? initializeApp(firebaseConfig);
    // Long polling is more reliable than WebChannel streaming on React Native.
    return initializeFirestore(app, { experimentalForceLongPolling: true });
  } catch (e) {
    console.warn('Firebase init failed, using local history only', e);
    return null;
  }
}

export const db = createDb();
