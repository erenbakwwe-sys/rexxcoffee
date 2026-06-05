import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, getDocs, addDoc, query, where, Timestamp } from 'firebase/firestore';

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

async function verifyAdminToken(req: Request) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Yetkisiz erişim: Oturum anahtarı bulunamadı');
  }
  const token = authHeader.split(' ')[1];
  const apiKey = firebaseConfig.apiKey;
  const lookupUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`;
  
  const lookupRes = await fetch(lookupUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token })
  });

  if (!lookupRes.ok) {
    throw new Error('Yetkisiz erişim: Geçersiz oturum anahtarı');
  }

  const lookupData = await lookupRes.json();
  const user = lookupData.users?.[0];
  if (!user || !user.email || !user.email.endsWith('@rexxcoffee.com')) {
    throw new Error('Yetkisiz erişim: Yönetici yetkisi bulunmuyor');
  }

  return user;
}

export async function POST(req: Request) {
  try {
    // Verify admin authentication token
    try {
      await verifyAdminToken(req);
    } catch (authErr: any) {
      return NextResponse.json({ success: false, error: authErr.message }, { status: 401 });
    }

    const { segment, message, channel } = await req.json();
    if (!segment || !message || !channel) {
      return NextResponse.json({ success: false, error: 'Eksik parametreler' }, { status: 400 });
    }

    // 1. Fetch Twilio configuration from settings
    const settingsSnap = await getDocs(collection(db, 'settings'));
    let twilioConfig: any = null;
    if (!settingsSnap.empty) {
      twilioConfig = settingsSnap.docs[0].data().twilioConfig || null;
    }

    // 2. Fetch all non-deleted customers
    const q = query(collection(db, 'customers'), where('isDeleted', '==', false));
    const snap = await getDocs(q);
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));

    // 3. Filter targets according to segment choice
    let targets: any[] = [];
    
    if (segment === 'all_customers') {
      targets = list;
    } else if (segment === 'inactive_14_days') {
      const startOf14DaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      targets = list.filter(c => {
        if (!c.lastVisit) return true; // never visited is inactive
        const date = c.lastVisit.toDate ? c.lastVisit.toDate() : new Date(c.lastVisit);
        return date < startOf14DaysAgo;
      });
    } else if (segment === 'no_rewards') {
      targets = list.filter(c => (c.rewardsClaimed || 0) === 0);
    } else {
      targets = list; // fallback
    }

    const targetCount = targets.length;
    let sentCount = 0;
    let failedCount = 0;

    // 4. Send messages
    const isTwilioConfigured = twilioConfig && twilioConfig.accountSid && twilioConfig.authToken;

    for (const t of targets) {
      try {
        if (channel === 'whatsapp' || channel === 'all') {
          if (isTwilioConfigured && twilioConfig.whatsappSender) {
            await sendTwilioMessage(
              twilioConfig.accountSid,
              twilioConfig.authToken,
              t.phone,
              twilioConfig.whatsappSender,
              message,
              true
            );
            sentCount++;
          } else {
            console.log(`[WHATSAPP SIMULATION] Sending template to phone: ${t.phone}`);
            sentCount++;
          }
        } else if (channel === 'push') {
          // Send SMS as fallback if Twilio is configured, otherwise simulate push
          if (isTwilioConfigured && twilioConfig.smsSender) {
            await sendTwilioMessage(
              twilioConfig.accountSid,
              twilioConfig.authToken,
              t.phone,
              twilioConfig.smsSender,
              message,
              false
            );
            sentCount++;
          } else {
            console.log(`[PUSH SIMULATION] Sending notification to ${t.name} (Token: ${t.fcmToken || 'None'})`);
            sentCount++;
          }
        } else {
          // email/other simulations
          console.log(`[EMAIL SIMULATION] Sending newsletter template to: ${t.email}`);
          sentCount++;
        }
      } catch (err) {
        console.error(`Failed sending to ${t.phone}:`, err);
        failedCount++;
      }
    }

    // 5. Save campaign log to Firestore
    await addDoc(collection(db, 'campaigns'), {
      message: message,
      channel: channel,
      segment: segment,
      sentCount: sentCount,
      targetCount: targetCount,
      status: failedCount === targetCount ? 'failed' : 'sent',
      createdAt: Timestamp.now()
    });

    return NextResponse.json({
      success: true,
      sentCount: sentCount,
      targetCount: targetCount,
      failedCount: failedCount
    });

  } catch (err: any) {
    console.error('Send campaign route error:', err);
    return NextResponse.json({ success: false, error: err.message || err }, { status: 500 });
  }
}
