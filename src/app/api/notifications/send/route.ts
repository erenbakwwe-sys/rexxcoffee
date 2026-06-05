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

// Helper function to send message using Twilio API directly
async function sendTwilioMessage(
  accountSid: string,
  authToken: string,
  to: string,
  from: string,
  body: string,
  isWhatsApp: boolean
) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  
  // Format phone number. Twilio needs E.164 (e.g. +905051234567).
  let formattedTo = to.replace(/[\s\(\)-]/g, '');
  if (formattedTo.startsWith('05')) {
    formattedTo = `+90${formattedTo.substring(1)}`;
  } else if (formattedTo.startsWith('5')) {
    formattedTo = `+90${formattedTo}`;
  } else if (!formattedTo.startsWith('+')) {
    formattedTo = `+${formattedTo}`;
  }

  const twilioTo = isWhatsApp ? `whatsapp:${formattedTo}` : formattedTo;
  const twilioFrom = isWhatsApp ? (from.startsWith('whatsapp:') ? from : `whatsapp:${from}`) : from;

  const params = new URLSearchParams();
  params.append('To', twilioTo);
  params.append('From', twilioFrom);
  params.append('Body', body);

  const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${basicAuth}`
    },
    body: params.toString()
  });

  if (!res.ok) {
    const errorData = await res.json();
    console.error(`Twilio Error sending to ${to}:`, errorData);
    throw new Error(errorData.message || 'Twilio API Error');
  }

  return await res.json();
}

export async function POST(req: Request) {
  try {
    // 1. Check API Key for request source validation
    const apiKey = req.headers.get('x-api-key');
    if (apiKey !== 'rexx-api-secret-key-2026') {
      return NextResponse.json({ success: false, error: 'Yetkisiz erişim: Geçersiz API anahtarı' }, { status: 401 });
    }

    const { phone, name, type, stampsCount, stampsRequired } = await req.json();
    if (!phone || !name || !type) {
      return NextResponse.json({ success: false, error: 'Eksik parametreler' }, { status: 400 });
    }

    // 2. Validate that the target phone number is actually a registered customer to prevent spamming arbitrary numbers
    const cleanPhone = phone.replace(/[\s\(\)-]/g, '');
    const customersQuery = query(
      collection(db, 'customers'),
      where('phone', '==', cleanPhone),
      where('isDeleted', '==', false)
    );
    const customerSnap = await getDocs(customersQuery);
    if (customerSnap.empty) {
      return NextResponse.json({ success: false, error: 'Yetkisiz erişim: Alıcı telefon numarası sistemde kayıtlı değil' }, { status: 404 });
    }

    // 3. Fetch settings from Firestore
    const settingsSnap = await getDocs(collection(db, 'settings'));
    let twilioConfig: any = null;
    let businessName = 'Rexx Coffee';
    if (!settingsSnap.empty) {
      const settingsData = settingsSnap.docs[0].data();
      twilioConfig = settingsData.twilioConfig || null;
      businessName = settingsData.businessName || 'Rexx Coffee';
    }

    if (!twilioConfig || !twilioConfig.accountSid || !twilioConfig.authToken) {
      console.log(`[SIMULATION] Notification to ${name} (${phone}) type: ${type}`);
      return NextResponse.json({ success: true, simulated: true });
    }

    // 2. Draft message text based on type
    let message = '';
    if (type === 'welcome') {
      message = `${businessName}: Sadakat programımıza hoş geldiniz, ${name}! Dijital kartınız oluşturuldu. Kahve siparişlerinizde barkodunuzu personele göstererek damga kazanabilirsiniz! 🎉`;
    } else if (type === 'stamp') {
      const count = stampsCount || 0;
      const reqCount = stampsRequired || 10;
      const remaining = Math.max(0, reqCount - count);
      
      if (remaining === 0) {
        message = `${businessName}: Tebrikler ${name}! 1 damga daha kazandınız ve toplamda ${count}/${reqCount} damgaya ulaşarak ÜCRETSİZ KAHVE ☕ kazandınız! Ödülünüzü profilinizden talep edebilirsiniz.`;
      } else {
        message = `${businessName}: Harika haber! Damga kartınıza yeni bir damga eklendi. Güncel durumunuz: ${count}/${reqCount}. Bedava kahve ödülünüze sadece ${remaining} damga kaldı! ☕`;
      }
    } else if (type === 'reward') {
      message = `${businessName}: Tebrikler ${name}! Hak ettiğiniz bedava kahve ödülünüz başarıyla kasada doğrulanarak teslim edildi. Afiyet olsun! Bizi tercih ettiğiniz için teşekkür ederiz. ☕✨`;
    }

    // 3. Send using Twilio (prefer WhatsApp if sender exists, fallback to SMS)
    if (twilioConfig.whatsappSender) {
      await sendTwilioMessage(
        twilioConfig.accountSid,
        twilioConfig.authToken,
        phone,
        twilioConfig.whatsappSender,
        message,
        true
      );
    } else if (twilioConfig.smsSender) {
      await sendTwilioMessage(
        twilioConfig.accountSid,
        twilioConfig.authToken,
        phone,
        twilioConfig.smsSender,
        message,
        false
      );
    } else {
      throw new Error('Twilio gönderici numarası yapılandırılmamış');
    }

    return NextResponse.json({ success: true });

  } catch (err: any) {
    console.error('Send notification API error:', err);
    return NextResponse.json({ success: false, error: err.message || err }, { status: 500 });
  }
}
