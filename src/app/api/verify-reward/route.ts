import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, doc, updateDoc, increment, addDoc, runTransaction, Timestamp } from 'firebase/firestore';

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

export async function POST(req: Request) {
  try {
    const { code, staffId } = await req.json();
    if (!code || !staffId) {
      return NextResponse.json({ valid: false, error: 'Eksik parametreler (code veya staffId)' }, { status: 400 });
    }

    const uppercaseCode = code.toUpperCase();
    const nowTimestamp = Timestamp.now();

    // Find staff and verify they are active to prevent deactivated staff or fake IDs from claiming rewards
    const staffDocSnap = await getDocs(collection(db, 'staff'));
    const matchedStaff = staffDocSnap.docs.find(d => d.id === staffId);
    if (!matchedStaff || !matchedStaff.data().isActive) {
      return NextResponse.json({ valid: false, error: 'Yetkisiz erişim: Geçersiz veya aktif olmayan personel kimliği' }, { status: 401 });
    }
    const staffName = matchedStaff.data().name || 'Personel';

    // 1. Try querying temporary rewardCodes first
    const rewardQuery = query(collection(db, 'rewardCodes'), where('code', '==', uppercaseCode));
    const rewardSnap = await getDocs(rewardQuery);

    if (!rewardSnap.empty) {
      const rewardDoc = rewardSnap.docs[0];
      const rewardData = rewardDoc.data();

      if (rewardData.isUsed) {
        return NextResponse.json({ valid: false, error: 'Bu kod zaten kullanılmış' }, { status: 400 });
      }

      const expiresAt = rewardData.expiresAt.toDate();
      if (expiresAt < new Date()) {
        return NextResponse.json({ valid: false, error: 'Kodun geçerlilik süresi dolmuş' }, { status: 400 });
      }

      // Mark temporary code as used, reset customer stamps, and increment rewards claimed inside a safe transaction
      try {
        await runTransaction(db, async (transaction) => {
          const codeDocRef = doc(db, 'rewardCodes', rewardDoc.id);
          const freshCodeDoc = await transaction.get(codeDocRef);
          if (!freshCodeDoc.exists()) {
            throw new Error('Kod bulunamadı');
          }
          if (freshCodeDoc.data().isUsed) {
            throw new Error('Bu kod zaten kullanılmış');
          }

          const customerDocRef = doc(db, 'customers', rewardData.customerId);
          const freshCustomerDoc = await transaction.get(customerDocRef);
          if (!freshCustomerDoc.exists()) {
            throw new Error('Müşteri bulunamadı');
          }

          transaction.update(codeDocRef, {
            isUsed: true,
            usedAt: nowTimestamp,
            usedByStaffId: staffId
          });

          const currentClaimed = freshCustomerDoc.data().rewardsClaimed || 0;
          transaction.update(customerDocRef, {
            stamps: 0,
            rewardsClaimed: currentClaimed + 1
          });
        });
      } catch (txErr: any) {
        return NextResponse.json({ valid: false, error: txErr.message || 'İşlem başarısız' }, { status: 400 });
      }

      // Fetch customer phone number
      let customerPhone = '';
      try {
        const customerSnapForPhone = await getDocs(collection(db, 'customers'));
        const match = customerSnapForPhone.docs.find(d => d.id === rewardData.customerId);
        if (match) {
          customerPhone = match.data().phone || '';
        }
      } catch (e) {
        console.error(e);
      }

      // Log the event
      await addDoc(collection(db, 'stampLogs'), {
        customerId: rewardData.customerId,
        customerName: rewardData.customerName,
        staffId: staffId,
        staffName: staffName,
        timestamp: nowTimestamp,
        type: 'reward_claimed'
      });

      // Trigger Twilio notification
      if (customerPhone) {
        try {
          const origin = new URL(req.url).origin;
          await fetch(`${origin}/api/notifications/send`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': 'rexx-api-secret-key-2026'
            },
            body: JSON.stringify({
              phone: customerPhone,
              name: rewardData.customerName,
              type: 'reward'
            })
          });
        } catch (err) {
          console.error('Failed to send notification:', err);
        }
      }

      return NextResponse.json({
        valid: true,
        customerName: rewardData.customerName,
        rewardTitle: rewardData.rewardTitle
      });
    }

    // 2. If not a temporary code, try querying customer's cardCode
    const customerQuery = query(
      collection(db, 'customers'),
      where('cardCode', '==', uppercaseCode),
      where('isDeleted', '==', false)
    );
    const customerSnap = await getDocs(customerQuery);

    if (!customerSnap.empty) {
      const customerDoc = customerSnap.docs[0];
      const customerData = customerDoc.data();

      // Fetch settings to get stampsRequired
      let stampsRequired = 10;
      let rewardDescription = 'Bedava Kahve ☕';
      const settingsSnap = await getDocs(collection(db, 'settings'));
      if (!settingsSnap.empty) {
        const settingsData = settingsSnap.docs[0].data();
        stampsRequired = settingsData.stampsRequired || 10;
        rewardDescription = settingsData.rewardDescription || 'Bedava Kahve ☕';
      }

      // Check stamps and perform reset inside a safe transaction to avoid double claims
      try {
        await runTransaction(db, async (transaction) => {
          const customerDocRef = doc(db, 'customers', customerDoc.id);
          const freshCustomerDoc = await transaction.get(customerDocRef);
          if (!freshCustomerDoc.exists()) {
            throw new Error('Müşteri bulunamadı');
          }

          const currentStamps = freshCustomerDoc.data().stamps || 0;
          if (currentStamps < stampsRequired) {
            throw new Error(`Yetersiz Damga! Ödül için en az ${stampsRequired} damga gerekir. (Mevcut: ${currentStamps})`);
          }

          const currentClaimed = freshCustomerDoc.data().rewardsClaimed || 0;
          transaction.update(customerDocRef, {
            stamps: 0,
            rewardsClaimed: currentClaimed + 1
          });
        });
      } catch (txErr: any) {
        return NextResponse.json({ valid: false, error: txErr.message || 'İşlem başarısız' }, { status: 400 });
      }

      // Log the event
      await addDoc(collection(db, 'stampLogs'), {
        customerId: customerDoc.id,
        customerName: customerData.name,
        staffId: staffId,
        staffName: staffName,
        timestamp: nowTimestamp,
        type: 'reward_claimed',
        adminNote: 'Referans koduyla doğrudan kasa doğrulaması'
      });

      // Trigger Twilio notification
      if (customerData.phone) {
        try {
          const origin = new URL(req.url).origin;
          await fetch(`${origin}/api/notifications/send`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': 'rexx-api-secret-key-2026'
            },
            body: JSON.stringify({
              phone: customerData.phone,
              name: customerData.name,
              type: 'reward'
            })
          });
        } catch (err) {
          console.error('Failed to send notification:', err);
        }
      }

      return NextResponse.json({
        valid: true,
        customerName: customerData.name,
        rewardTitle: rewardDescription
      });
    }

    // 3. Neither matches
    return NextResponse.json({ valid: false, error: 'Geçersiz kod veya sadakat kodu' }, { status: 400 });

  } catch (err: any) {
    console.error('Verify reward endpoint error:', err);
    return NextResponse.json({ valid: false, error: err.message || err }, { status: 500 });
  }
}
