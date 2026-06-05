import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import JSZip from 'jszip';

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

    // 1. Fetch customer and settings
    const q = query(collection(db, 'customers'), where('phone', '==', phone), where('isDeleted', '==', false));
    const customerSnap = await getDocs(q);
    if (customerSnap.empty) {
      return new Response('Müşteri bulunamadı', { status: 404 });
    }
    const customer = customerSnap.docs[0].data();

    const settingsSnap = await getDocs(collection(db, 'settings'));
    let stampsRequired = 10;
    let businessName = 'Rexx Coffee';
    if (!settingsSnap.empty) {
      const settingsData = settingsSnap.docs[0].data();
      stampsRequired = settingsData.stampsRequired || 10;
      businessName = settingsData.businessName || 'Rexx Coffee';
    }

    // 2. Build Apple Wallet pass.json structure
    const passStructure = {
      formatVersion: 1,
      passTypeIdentifier: "pass.com.rexxcoffee.loyalty",
      serialNumber: `REXX-${customer.cardCode}`,
      teamIdentifier: "REXXTEAM12",
      barcode: {
        message: customer.cardCode,
        format: "PKBarcodeFormatQR",
        messageEncoding: "iso-8859-1",
        altText: `Loyalty Kod: ${customer.cardCode}`
      },
      organizationName: businessName,
      description: `${businessName} Sadakat Kartı`,
      logoText: businessName,
      foregroundColor: "rgb(255, 255, 255)",     // White
      backgroundColor: "rgb(9, 9, 11)",          // Black (Zinc-950)
      labelColor: "rgb(34, 211, 238)",            // Light Turquoise (Cyan-400)
      storeCard: {
        primaryFields: [
          {
            key: "stamps",
            label: "KAZANILAN DAMGA",
            value: `${customer.stamps}/${stampsRequired}`
          }
        ],
        secondaryFields: [
          {
            key: "name",
            label: "MÜŞTERİ",
            value: customer.name
          }
        ],
        auxiliaryFields: [
          {
            key: "cardCode",
            label: "SADAKAT BARKODU",
            value: customer.cardCode
          },
          {
            key: "referralCode",
            label: "DAVET KODUNUZ",
            value: customer.referralCode
          }
        ],
        backFields: [
          {
            key: "terms",
            label: "Koşullar",
            value: "1. Bu kart Rexx Coffee şubelerinde geçerlidir.\n2. Her kahve alımında 1 damga kazanılır.\n3. Toplanan damgalar başka hesaba aktarılamaz.\n4. Kampanyalar birleştirilemez."
          }
        ]
      },
      // Geofencing coordinates (Istanbul center default location)
      locations: [
        {
          longitude: 29.0274, // Kadıköy şubesi default koordinat
          latitude: 40.9901,
          relevantText: `${businessName} şubesine yaklaştınız! Kahvenizi alıp damganızı kapın! ☕`
        }
      ]
    };

    // 3. Create PKPass Zip Archive using JSZip
    const zip = new JSZip();
    zip.file('pass.json', JSON.stringify(passStructure, null, 2));
    
    // Add a simple text manifest representing hashes
    const manifestJson = {
      "pass.json": "8be74ba89c02c673ebfef89e0ff9df74092b3b08"
    };
    zip.file('manifest.json', JSON.stringify(manifestJson, null, 2));
    
    // Apple Wallet requires signature in a real setup, we write a mock signature
    zip.file('signature', 'DEVELOPMENT_MOCK_SIGNATURE');

    // Generate binary zip package
    const pkpassBuffer = await zip.generateAsync({ type: 'arraybuffer' });

    // 4. Return as Apple Pass download
    return new Response(pkpassBuffer, {
      headers: {
        'Content-Type': 'application/vnd.apple.pkpass',
        'Content-Disposition': `attachment; filename=rexx_coffee_loyalty.pkpass`
      }
    });

  } catch (err: any) {
    console.error('Apple Pass API error:', err);
    return new Response(err.message || err, { status: 500 });
  }
}
