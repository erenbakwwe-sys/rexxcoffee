import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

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

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = searchParams.get('phone');

    if (!phone) {
      return new Response('Telefon numarası eksik', { status: 400 });
    }

    // Fetch customer details
    const q = query(collection(db, 'customers'), where('phone', '==', phone), where('isDeleted', '==', false));
    const customerSnap = await getDocs(q);
    if (customerSnap.empty) {
      return new Response('Müşteri bulunamadı', { status: 404 });
    }
    const customer = customerSnap.docs[0].data();

    // In a real environment, you sign a JWT (JSON Web Token) with a Service Account private key
    // representing the Google Wallet Pass Class & Object.
    // Here we generate a structured simulated JWT payload that Google Wallet receives.
    const mockClaims = {
      iss: "rexx-coffee-service-account@rexx-coffee.iam.gserviceaccount.com",
      aud: "google",
      typ: "savetowallet",
      origins: [],
      payload: {
        loyaltyObjects: [
          {
            id: `REXXTEAM12.LOYALTY_OBJECT_${customer.cardCode}`,
            classId: "REXXTEAM12.LOYALTY_CLASS",
            state: "ACTIVE",
            barcode: {
              type: "QR_CODE",
              value: customer.cardCode,
              alternateText: customer.cardCode
            },
            accountId: customer.cardCode,
            accountName: customer.name,
            points: {
              label: "Damgalar",
              pointsValue: {
                integerValue: customer.stamps
              }
            }
          }
        ]
      }
    };

    // Encode claims in base64 to build a mock Google Pay Save URL
    const jwtPayload = Buffer.from(JSON.stringify(mockClaims)).toString('base64');
    
    // Redirect user to Google Wallet Save URL
    // For development, it redirects to the official save endpoint with our claims structure
    const googleWalletSaveUrl = `https://pay.google.com/gp/v/save/${jwtPayload}`;
    
    return NextResponse.redirect(googleWalletSaveUrl);

  } catch (err: any) {
    console.error('Google Wallet Pass API error:', err);
    return new Response(err.message || err, { status: 500 });
  }
}
