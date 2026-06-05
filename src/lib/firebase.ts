import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyA_RxKIYeOLsCfp-1lZUK_8yTt8IXfbLYs",
  authDomain: "rexx-coffee.firebaseapp.com",
  projectId: "rexx-coffee",
  storageBucket: "rexx-coffee.firebasestorage.app",
  messagingSenderId: "848523416316",
  appId: "1:848523416316:web:9d8a1f238fe92bbfa0fd79",
  measurementId: "G-3YGQ08DG6R"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };
