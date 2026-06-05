import { NextResponse } from 'next/server';

const firebaseConfig = {
  apiKey: "AIzaSyA_RxKIYeOLsCfp-1lZUK_8yTt8IXfbLYs",
  authDomain: "rexx-coffee.firebaseapp.com",
  projectId: "rexx-coffee",
  storageBucket: "rexx-coffee.firebasestorage.app",
  messagingSenderId: "848523416316",
  appId: "1:848523416316:web:9d8a1f238fe92bbfa0fd79",
  measurementId: "G-3YGQ08DG6R"
};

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
      return NextResponse.json({ error: authErr.message }, { status: 401 });
    }

    const { purpose, tone } = await req.json();
    if (!purpose || !tone) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;

    // Predefined Fallback Turkish marketing messages
    const fallbacks: Record<string, Record<string, string>> = {
      indirim: {
        samimi: '☕ Rexx Coffee\'da bugün tüm içeceklerde %20 indirim! Sıcak bir kahve molası için seni bekliyoruz 🌟',
        özel: '🎁 Rexx Coffee ayrıcalıklı üyesi olarak bugüne özel içeceklerinde %25 indirim kuponun hazır! Keyifli anlar dileriz 💝',
        acil: '⚡ Son 24 Saat! Rexx Coffee\'da seçkin çekirdeklerle hazırlanan lezzetlerdeki indirimleri kaçırmamak için acele et! 🔥'
      },
      kutlama: {
        samimi: '🎉 Rexx Coffee ailesi olarak mutlu günler dileriz! Birlikte nice güzel ve kahve kokulu anlara! ☕✨',
        özel: '👑 Değerli misafirimiz, bu özel gününüzü kutlar, size özel ikramımız olan hediye kahvenizi almak için şubemize davet ederiz 🎂',
        acil: '🎊 Bugüne Özel Sürpriz! Doğum gününüz kutlu olsun. Rexx Coffee\'den hediye kahvenizi almak için bugün son gün! 🥳'
      },
      hatırlatma: {
        samimi: '👋 Seni çok özledik! Rexx Coffee\'da favori kahven taze çekildi, seni bekliyor. Gel, bir mola ver ☕💛',
        özel: '🌟 Sadık misafirimiz, arayı açtık! Rexx Coffee premium deneyimini tekrar yaşamanız için size özel sürprizler hazırladık 🎁',
        acil: '⏰ Biriken pullarınızı kontrol ettiniz mi? Hediye kahvenizi kazanmaya çok yakınsınız! Rexx Coffee\'ye uğramayı unutmayın! 🏆'
      }
    };

    if (apiKey) {
      try {
        const systemPrompt = 'Sen bir Türkçe pazarlama metni yazarısın. Rexx Coffee kahve dükkanı için kısa, etkili kampanya mesajları yaz. Mesajlar 150 karakteri geçmemeli ve emoji içermeli.';
        const prompt = `Amacı "${purpose}" ve iletişim tonu "${tone}" olan bir pazarlama mesajı üret.`;

        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 150,
            system: systemPrompt,
            messages: [{ role: 'user', content: prompt }]
          })
        });

        const data = await res.json();
        if (res.ok && data.content && data.content[0]) {
          return NextResponse.json({ message: data.content[0].text });
        }
      } catch (aiErr) {
        console.error('Claude API call failed, falling back:', aiErr);
      }
    }

    // Fallback logic
    const category = fallbacks[purpose] || fallbacks['indirim'];
    const message = category[tone] || category['samimi'];

    return NextResponse.json({ message });

  } catch (err: any) {
    console.error('Generate AI route error:', err);
    return NextResponse.json({ error: err.message || err }, { status: 500 });
  }
}
