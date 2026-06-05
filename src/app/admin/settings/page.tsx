'use client';

import React, { useEffect, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { QRCodeSVG } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import { Settings, settingsSchema, DEFAULT_SETTINGS } from '@/lib/types';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/components/ui/Toast';
import { Settings2, Sliders, Smartphone, QrCode, Download, Printer } from 'lucide-react';

export default function SettingsAdminPage() {
  const { toast } = useToast();
  const [settingsDocId, setSettingsDocId] = useState('main');
  const [appUrl, setAppUrl] = useState('https://rexx-coffee.web.app/card');
  const [isLoading, setIsLoading] = useState(true);

  // Forms
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      businessName: '',
      businessPhone: '',
      stampsRequired: 10,
      rewardDescription: '',
      referralBonus: 2,
      googleMapsUrl: '',
    },
  });

  const [whatsapp, setWhatsapp] = useState({
    senderId: '',
    provider: 'meta',
    apiKey: '',
  });

  const [emailJS, setEmailJS] = useState({
    serviceId: '',
    templateId: '',
    publicKey: '',
  });

  const [twilio, setTwilio] = useState({
    accountSid: '',
    authToken: '',
    smsSender: '',
    whatsappSender: '',
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setAppUrl(`${window.location.origin}/card`);
    }
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const snap = await getDocs(collection(db, 'settings'));
      let data = DEFAULT_SETTINGS;
      let docId = 'main';

      if (!snap.empty) {
        const docSnap = snap.docs[0];
        docId = docSnap.id;
        data = docSnap.data() as Settings;
      } else {
        // If settings doc doesn't exist, seed it
        await setDoc(doc(db, 'settings', 'main'), DEFAULT_SETTINGS);
      }

      setSettingsDocId(docId);

      // Populate forms
      setValue('businessName', data.businessName);
      setValue('businessPhone', data.businessPhone || '');
      setValue('stampsRequired', data.stampsRequired);
      setValue('rewardDescription', data.rewardDescription);
      setValue('referralBonus', data.referralBonus);
      setValue('googleMapsUrl', data.googleMapsUrl || '');

      if (data.whatsappConfig) {
        setWhatsapp({
          senderId: data.whatsappConfig.senderId || '',
          provider: data.whatsappConfig.provider || 'meta',
          apiKey: data.whatsappConfig.apiKey || '',
        });
      }

      if (data.emailConfig) {
        setEmailJS({
          serviceId: data.emailConfig.serviceId || '',
          templateId: data.emailConfig.templateId || '',
          publicKey: data.emailConfig.publicKey || '',
        });
      }

      if (data.twilioConfig) {
        setTwilio({
          accountSid: data.twilioConfig.accountSid || '',
          authToken: data.twilioConfig.authToken || '',
          smsSender: data.twilioConfig.smsSender || '',
          whatsappSender: data.twilioConfig.whatsappSender || '',
        });
      }
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Ayarlar yüklenemedi.',
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const onGeneralSubmit = async (data: any) => {
    try {
      await updateDoc(doc(db, 'settings', settingsDocId), {
        businessName: data.businessName,
        businessPhone: data.businessPhone,
        stampsRequired: Number(data.stampsRequired),
        rewardDescription: data.rewardDescription,
        referralBonus: Number(data.referralBonus),
        googleMapsUrl: data.googleMapsUrl,
      });

      toast({
        title: 'Ayarlar Kaydedildi',
        description: 'Genel ayarlar başarıyla güncellendi.',
        variant: 'success',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Ayarlar güncellenirken bir sorun oluştu.',
        variant: 'error',
      });
    }
  };

  const handleSaveWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'settings', settingsDocId), {
        whatsappConfig: whatsapp,
      });
      toast({
        title: 'Entegrasyon Kaydedildi',
        description: 'WhatsApp Business API ayarları güncellendi.',
        variant: 'success',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'WhatsApp ayarları kaydedilemedi.',
        variant: 'error',
      });
    }
  };

  const handleSaveEmailJS = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'settings', settingsDocId), {
        emailConfig: emailJS,
      });
      toast({
        title: 'Entegrasyon Kaydedildi',
        description: 'EmailJS ayarları güncellendi.',
        variant: 'success',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'EmailJS ayarları kaydedilemedi.',
        variant: 'error',
      });
    }
  };

  const handleSaveTwilio = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'settings', settingsDocId), {
        twilioConfig: twilio,
      });
      toast({
        title: 'Entegrasyon Kaydedildi',
        description: 'Twilio SMS & WhatsApp ayarları güncellendi.',
        variant: 'success',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Twilio ayarları kaydedilemedi.',
        variant: 'error',
      });
    }
  };

  const handleDownloadQR = () => {
    const svgElement = document.getElementById('settings-qr-svg');
    if (!svgElement) return;

    const svgString = new XMLSerializer().serializeToString(svgElement);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = 512;
      canvas.height = 512;
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 512, 512);
        ctx.drawImage(img, 32, 32, 448, 448);
        
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.download = 'rexx-coffee-qr.png';
        a.href = url;
        a.click();
      }
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgString)));
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // 1. Draw Gold Frame Border
    doc.setDrawColor(212, 175, 55); // Gold
    doc.setLineWidth(1.5);
    doc.rect(10, 10, 190, 277);
    
    doc.setLineWidth(0.5);
    doc.rect(13, 13, 184, 271);

    // 2. Draw Top Heading
    doc.setTextColor(26, 14, 5); // Coffee Dark
    doc.setFont('times', 'bold');
    doc.setFontSize(28);
    doc.text('REXX COFFEE', 105, 45, { align: 'center' });

    doc.setFont('times', 'normal');
    doc.setFontSize(14);
    doc.setTextColor(122, 82, 64); // Medium Coffee
    doc.text('DİJİTAL SADAKAT KARTINIZ', 105, 55, { align: 'center' });

    // Decorative line
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.7);
    doc.line(60, 62, 150, 62);

    // 3. QR Code SVG Extraction and Placement
    const svgElement = document.getElementById('settings-qr-svg');
    if (svgElement) {
      const svgString = new XMLSerializer().serializeToString(svgElement);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        canvas.width = 1000;
        canvas.height = 1000;
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 1000, 1000);
          ctx.drawImage(img, 0, 0, 1000, 1000);
          
          const qrDataUrl = canvas.toDataURL('image/jpeg');
          
          // Embed image in PDF center
          doc.addImage(qrDataUrl, 'JPEG', 50, 85, 110, 110);

          // 4. Instructions texts
          doc.setTextColor(26, 14, 5);
          doc.setFont('times', 'bold');
          doc.setFontSize(16);
          doc.text('KAHVENİ AL, PULUNU TOPLA!', 105, 215, { align: 'center' });

          doc.setFont('times', 'normal');
          doc.setFontSize(11);
          doc.setTextColor(122, 82, 64);
          doc.text('1. Telefonunuzun kamerasını açarak QR kodu taratın.', 105, 227, { align: 'center' });
          doc.text('2. Sadakat kartı profilinizi oluşturun.', 105, 234, { align: 'center' });
          doc.text('3. Sipariş verirken personelden pulunuzu talep edin.', 105, 241, { align: 'center' });
          doc.text('4. 10 pul biriktirin, bedava kahve kazanın!', 105, 248, { align: 'center' });

          // 5. Footer stampify marca
          doc.setFontSize(9);
          doc.setTextColor(168, 144, 128);
          doc.text('Powered by Stampify Digital Loyalty Systems', 105, 272, { align: 'center' });

          doc.save('rexx-coffee-qr-poster.pdf');
        }
      };

      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgString)));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 skeleton w-full max-w-sm" />
        <div className="h-64 skeleton w-full" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Radix Tabs container */}
      <Tabs.Root defaultValue="general" className="flex flex-col md:flex-row gap-6">
        <Tabs.List className="flex flex-row md:flex-col bg-white/50 border border-border-light p-1.5 rounded-2xl md:w-56 h-fit gap-1 flex-shrink-0 shadow-sm">
          <Tabs.Trigger
            value="general"
            className="flex-1 md:flex-initial flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-coffee-500 data-[state=active]:bg-gold-gradient data-[state=active]:text-white transition-all outline-none text-left"
          >
            <Sliders className="w-4 h-4" />
            Genel Ayarlar
          </Tabs.Trigger>
          <Tabs.Trigger
            value="integrations"
            className="flex-1 md:flex-initial flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-coffee-500 data-[state=active]:bg-gold-gradient data-[state=active]:text-white transition-all outline-none text-left"
          >
            <Smartphone className="w-4 h-4" />
            Entegrasyonlar
          </Tabs.Trigger>
          <Tabs.Trigger
            value="qrcode"
            className="flex-1 md:flex-initial flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-coffee-500 data-[state=active]:bg-gold-gradient data-[state=active]:text-white transition-all outline-none text-left"
          >
            <QrCode className="w-4 h-4" />
            QR Kod İndir
          </Tabs.Trigger>
        </Tabs.List>

        <div className="flex-1 min-w-0">
          {/* TAB 1: GENERAL SETTINGS */}
          <Tabs.Content value="general" className="glass-premium rounded-3xl p-6 border border-border-gold/30 focus:outline-none space-y-4">
            <h3 className="text-sm font-bold text-coffee-950 uppercase tracking-wide border-b border-border-light pb-2">
              GENEL İŞLETME AYARLARI
            </h3>
            
            <form onSubmit={handleSubmit(onGeneralSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">İşletme Adı</label>
                  <input
                    type="text"
                    {...register('businessName')}
                    className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                  />
                  {errors.businessName && <span className="text-[10px] text-red-500">{errors.businessName.message as string}</span>}
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">İşletme Telefonu</label>
                  <input
                    type="text"
                    {...register('businessPhone')}
                    className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Gereken Damga Sayısı</label>
                  <input
                    type="number"
                    {...register('stampsRequired', { valueAsNumber: true })}
                    className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                  />
                  {errors.stampsRequired && <span className="text-[10px] text-red-500">{errors.stampsRequired.message as string}</span>}
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Referans Bonusu (Damga)</label>
                  <input
                    type="number"
                    {...register('referralBonus', { valueAsNumber: true })}
                    className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                  />
                  {errors.referralBonus && <span className="text-[10px] text-red-500">{errors.referralBonus.message as string}</span>}
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Kazanılacak Ödül Açıklaması</label>
                  <input
                    type="text"
                    {...register('rewardDescription')}
                    placeholder="Bedava Kahve ☕"
                    className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                  />
                  {errors.rewardDescription && <span className="text-[10px] text-red-500">{errors.rewardDescription.message as string}</span>}
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Google Haritalar Yorum Linki</label>
                  <input
                    type="text"
                    {...register('googleMapsUrl')}
                    placeholder="https://maps.google.com/..."
                    className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                  />
                  {errors.googleMapsUrl && <span className="text-[10px] text-red-500">{errors.googleMapsUrl.message as string}</span>}
                </div>
              </div>

              <button
                type="submit"
                className="bg-gold-gradient text-white font-bold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider shadow hover:shadow-gold/25 transition-all mt-4"
              >
                Kaydet
              </button>
            </form>
          </Tabs.Content>

          {/* TAB 2: INTEGRATIONS */}
          <Tabs.Content value="integrations" className="focus:outline-none space-y-6">
            {/* WhatsApp Integration Form */}
            <div className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-4">
              <h3 className="text-sm font-bold text-coffee-950 uppercase tracking-wide border-b border-border-light pb-2">
                WHATSAPP BUSINESS API ENTEGRASYONU
              </h3>
              
              <form onSubmit={handleSaveWhatsApp} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Gönderici ID</label>
                    <input
                      type="text"
                      value={whatsapp.senderId}
                      onChange={(e) => setWhatsapp({ ...whatsapp, senderId: e.target.value })}
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Sağlayıcı</label>
                    <input
                      type="text"
                      value={whatsapp.provider}
                      onChange={(e) => setWhatsapp({ ...whatsapp, provider: e.target.value })}
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">API Anahtarı (Bearer Token)</label>
                    <input
                      type="password"
                      value={whatsapp.apiKey}
                      onChange={(e) => setWhatsapp({ ...whatsapp, apiKey: e.target.value })}
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="bg-gold-gradient text-white font-bold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider shadow hover:shadow-gold/25 transition-all"
                >
                  WhatsApp Ayarlarını Kaydet
                </button>
              </form>
            </div>

            {/* EmailJS Integration Form */}
            <div className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-4">
              <h3 className="text-sm font-bold text-coffee-950 uppercase tracking-wide border-b border-border-light pb-2">
                EMAILJS ENTEGRASYONU
              </h3>
              
              <form onSubmit={handleSaveEmailJS} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Service ID</label>
                    <input
                      type="text"
                      value={emailJS.serviceId}
                      onChange={(e) => setEmailJS({ ...emailJS, serviceId: e.target.value })}
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Template ID</label>
                    <input
                      type="text"
                      value={emailJS.templateId}
                      onChange={(e) => setEmailJS({ ...emailJS, templateId: e.target.value })}
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Public Key (User ID)</label>
                    <input
                      type="text"
                      value={emailJS.publicKey}
                      onChange={(e) => setEmailJS({ ...emailJS, publicKey: e.target.value })}
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="bg-gold-gradient text-white font-bold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider shadow hover:shadow-gold/25 transition-all"
                >
                  EmailJS Ayarlarını Kaydet
                </button>
              </form>
            </div>

            {/* Twilio Integration Form */}
            <div className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-4">
              <h3 className="text-sm font-bold text-coffee-950 uppercase tracking-wide border-b border-border-light pb-2 flex items-center justify-between">
                <span>TWILIO SMS & WHATSAPP ENTEGRASYONU</span>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-600 border border-emerald-500/15 px-2 py-0.5 rounded-full uppercase">Gerçek Zamanlı</span>
              </h3>
              
              <form onSubmit={handleSaveTwilio} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Twilio Account SID</label>
                    <input
                      type="text"
                      value={twilio.accountSid}
                      onChange={(e) => setTwilio({ ...twilio, accountSid: e.target.value })}
                      placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Twilio Auth Token</label>
                    <input
                      type="password"
                      value={twilio.authToken}
                      onChange={(e) => setTwilio({ ...twilio, authToken: e.target.value })}
                      placeholder="••••••••••••••••••••••••••••••••"
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">SMS Gönderici Adı / Numarası (Alphanumeric/Sender)</label>
                    <input
                      type="text"
                      value={twilio.smsSender}
                      onChange={(e) => setTwilio({ ...twilio, smsSender: e.target.value })}
                      placeholder="+1234567890 veya REXXCOFFEE"
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">WhatsApp Gönderici Numarası</label>
                    <input
                      type="text"
                      value={twilio.whatsappSender}
                      onChange={(e) => setTwilio({ ...twilio, whatsappSender: e.target.value })}
                      placeholder="whatsapp:+14155238886 (Twilio Sandbox)"
                      className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="bg-gold-gradient text-white font-bold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider shadow hover:shadow-gold/25 transition-all"
                >
                  Twilio Ayarlarını Kaydet
                </button>
              </form>
            </div>
          </Tabs.Content>

          {/* TAB 3: QR CODE DOWNLOAD POSTER */}
          <Tabs.Content value="qrcode" className="glass-premium rounded-3xl p-6 border border-border-gold/30 focus:outline-none space-y-6">
            <h3 className="text-sm font-bold text-coffee-950 uppercase tracking-wide border-b border-border-light pb-2">
              İŞLETME QR KOD POSTERİ
            </h3>
            
            <div className="flex flex-col md:flex-row gap-6 items-center">
              {/* Live QR Code Box */}
              <div className="p-4 bg-white border border-border-gold rounded-2xl shadow-inner flex items-center justify-center">
                <QRCodeSVG
                  id="settings-qr-svg"
                  value={appUrl}
                  size={180}
                  level="H"
                  includeMargin={true}
                />
              </div>

              <div className="space-y-4 flex-1 text-center md:text-left">
                <div>
                  <h4 className="text-sm font-bold text-coffee-900">Posterinizi Yazdırın</h4>
                  <p className="text-xs text-coffee-500 leading-relaxed mt-1">
                    Bu QR kod müşterilerinizin telefonlarından doğrudan sadakat kartı uygulamasına yönlenmelerini sağlar. Aşağıdaki butonları kullanarak görseli indirebilir veya A4 boyutunda şık bir masa posteri oluşturabilirsiniz.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 justify-center md:justify-start pt-2">
                  <button
                    onClick={handleDownloadQR}
                    className="bg-white border border-border-light hover:bg-coffee-50 text-coffee-800 font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5 focus:outline-none"
                  >
                    <Download className="w-4 h-4 text-gold" />
                    PNG Olarak İndir
                  </button>

                  <button
                    onClick={handleDownloadPDF}
                    className="bg-gold-gradient text-white font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow hover:shadow-gold/35 transition-all flex items-center gap-1.5 focus:outline-none btn-shimmer"
                  >
                    <Printer className="w-4 h-4" />
                    A4 Poster (PDF) İndir
                  </button>
                </div>
              </div>
            </div>
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </div>
  );
}
