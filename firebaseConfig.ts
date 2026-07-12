import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC0VYA79eTnUVIAL3NXr1AH0Q1j717xQlM",
  authDomain: "bisttrade.firebaseapp.com",
  projectId: "bisttrade",
  storageBucket: "bisttrade.firebasestorage.app",
  messagingSenderId: "388426597112",
  appId: "1:388426597112:web:c2a769cee0eb49fdfdf10d",
};

const app =
  getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApp();

let authInstance;

try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const db = getFirestore(app);