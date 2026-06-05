import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, collection, query, where, getDocs, Timestamp } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyA_RxKIYeOLsCfp-1lZUK_8yTt8IXfbLYs",
  authDomain: "rexx-coffee.firebaseapp.com",
  projectId: "rexx-coffee",
  storageBucket: "rexx-coffee.firebasestorage.app",
  messagingSenderId: "848523416316",
  appId: "1:848523416316:web:9d8a1f238fe92bbfa0fd79",
  measurementId: "G-3YGQ08DG6R"
};

// Initialize server-side firebase client SDK instance
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

// Simple Node-compatible SHA-256 function
async function serverHashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get('key');
  if (key !== 'rexx123') {
    return NextResponse.json({ success: false, error: 'Yetkisiz erişim: Geçersiz kurulum anahtarı' }, { status: 401 });
  }

  const logs: string[] = [];
  try {
    // 1. Seed Settings Main Document
    const settingsDocRef = doc(db, 'settings', 'main');
    const settingsSnap = await getDoc(settingsDocRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsDocRef, {
        stampsRequired: 10,
        rewardDescription: 'Bedava Kahve ☕',
        businessName: 'Rexx Coffee',
        businessPhone: '',
        googleMapsUrl: '',
        referralBonus: 1
      });
      logs.push('Settings seeded successfully.');
    } else {
      logs.push('Settings already exists, skipped.');
    }

    // 2. Seed default Staff member "Eren" with PIN "1234"
    const staffQuery = query(collection(db, 'staff'), where('name', '==', 'Eren'));
    const staffSnap = await getDocs(staffQuery);
    if (staffSnap.empty) {
      const hashedPin = await serverHashPin('1234');
      const staffDocRef = doc(collection(db, 'staff'));
      await setDoc(staffDocRef, {
        name: 'Eren',
        pin: hashedPin,
        totalStampsGiven: 0,
        isActive: true,
        createdAt: Timestamp.now()
      });
      logs.push('Staff "Eren" created with default PIN "1234".');
    } else {
      logs.push('Staff "Eren" already exists, skipped.');
    }

    // 3. Create Admin logins using Firebase Auth REST API
    const adminAccounts = [
      { email: 'admin@rexxcoffee.com', password: 'admin123' },
      { email: 'patron@rexxcoffee.com', password: 'RexxPatron!' },
      { email: 'mudur@rexxcoffee.com', password: 'RexxMudur!' }
    ];

    for (const acc of adminAccounts) {
      try {
        const res = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${firebaseConfig.apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: acc.email,
              password: acc.password,
              returnSecureToken: true
            })
          }
        );

        const data = await res.json();
        if (res.ok) {
          logs.push(`Auth User created: ${acc.email}`);
        } else if (data.error && data.error.message === 'EMAIL_EXISTS') {
          logs.push(`Auth User already exists: ${acc.email}, skipped.`);
        } else {
          logs.push(`Auth User creation error: ${acc.email} - ${data.error ? data.error.message : 'Unknown'}`);
        }
      } catch (authErr: any) {
        logs.push(`Auth API error for ${acc.email}: ${authErr.message || authErr}`);
      }
    }

    return NextResponse.json({ success: true, logs });
  } catch (err: any) {
    console.error('Setup endpoint error:', err);
    return NextResponse.json({ success: false, error: err.message || err }, { status: 500 });
  }
}
