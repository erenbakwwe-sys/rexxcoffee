'use client';

import React, { useState, useEffect } from 'react';
import { Users, Clock, Gift, Megaphone, Bell, MessageCircle, Mail, Sparkles, AlertCircle, ArrowLeft, ArrowRight, Send } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { Campaign } from '@/lib/types';
import { db, auth } from '@/lib/firebase';
import { collection, getDocs, query, orderBy, Timestamp } from 'firebase/firestore';
import { formatDate, toDate, truncate } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';

export default function CampaignsAdminPage() {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [campaigns, setCampaigns] = useState<(Campaign & { id: string })[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  // Wizard States
  const [selectedSegment, setSelectedSegment] = useState<'all_customers' | 'inactive_14_days' | 'no_rewards' | ''>('');
  const [message, setMessage] = useState('');
  const [selectedChannel, setSelectedChannel] = useState<'push' | 'whatsapp' | 'email' | 'all' | ''>('');
  const [targetCount, setTargetCount] = useState(0);

  // AI Modal States
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiPurpose, setAiPurpose] = useState('indirim');
  const [aiTone, setAiTone] = useState('samimi');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const fetchCampaigns = async () => {
    setIsLoadingHistory(true);
    try {
      const q = query(collection(db, 'campaigns'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      setCampaigns(list);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  // Update target customer count based on segment choice
  useEffect(() => {
    const calcTargetCount = async () => {
      if (!selectedSegment) return;
      try {
        const snap = await getDocs(collection(db, 'customers'));
        const list = snap.docs.map(d => d.data());
        const activeList = list.filter(c => !c.isDeleted);
        
        let count = 0;
        if (selectedSegment === 'all_customers') {
          count = activeList.length;
        } else if (selectedSegment === 'inactive_14_days') {
          const startOf14DaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
          count = activeList.filter(c => {
            if (!c.lastVisit) return true; // Never visited is inactive
            return toDate(c.lastVisit) < startOf14DaysAgo;
          }).length;
        } else if (selectedSegment === 'no_rewards') {
          count = activeList.filter(c => (c.rewardsClaimed || 0) === 0).length;
        }
        
        setTargetCount(count);
      } catch (err) {
        console.error(err);
      }
    };
    calcTargetCount();
  }, [selectedSegment]);

  const handleGenerateAiText = async () => {
    setIsGenerating(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          purpose: aiPurpose,
          tone: aiTone,
        }),
      });
      const result = await response.json();
      if (response.ok && result.message) {
        setMessage(result.message);
        toast({
          title: 'Metin Üretildi',
          description: 'AI kampanya metni başarıyla aktarıldı.',
          variant: 'success',
        });
        setIsAiOpen(false);
      } else {
        throw new Error();
      }
    } catch (err) {
      toast({
        title: 'Hata',
        description: 'Metin oluşturulamadı. Şablonlar yüklenemedi.',
        variant: 'error',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendCampaign = async () => {
    if (!selectedSegment || !message || !selectedChannel) return;

    setIsSending(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();

      const response = await fetch('/api/campaigns/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          segment: selectedSegment,
          message: message,
          channel: selectedChannel,
        }),
      });

      const result = await response.json();
      if (response.ok && result.success) {
        toast({
          title: 'Kampanya Gönderildi',
          description: `${result.targetCount} müşteriye başarıyla yayınlandı.`,
          variant: 'success',
        });
        
        // Reset wizard
        setStep(1);
        setSelectedSegment('');
        setMessage('');
        setSelectedChannel('');
        
        fetchCampaigns();
      } else {
        throw new Error();
      }
    } catch (err) {
      toast({
        title: 'Hata',
        description: 'Kampanya gönderilirken bir sorun oluştu.',
        variant: 'error',
      });
    } finally {
      setIsSending(false);
    }
  };

  const getSegmentLabel = (val: string) => {
    if (val === 'all_customers') return 'Tüm Müşteriler';
    if (val === 'inactive_14_days') return '14+ Gündür Aktif Olmayanlar';
    if (val === 'no_rewards') return 'Hiç Ödül Kazanmayanlar';
    return '';
  };

  const getChannelLabel = (val: string) => {
    if (val === 'push') return 'Push Bildirim';
    if (val === 'whatsapp') return 'WhatsApp';
    if (val === 'email') return 'E-posta';
    if (val === 'all') return 'Tüm Kanallar';
    return '';
  };

  return (
    <div className="space-y-8">
      {/* 4-Step wizard UI */}
      <div className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-6">
        <div className="flex justify-between items-center pb-4 border-b border-border-light">
          <h3 className="text-sm font-bold text-coffee-950 uppercase tracking-wider flex items-center gap-1.5">
            <Megaphone className="w-5 h-5 text-gold" />
            YENİ KAMPANYA SİHİRBAZI
          </h3>
          <div className="flex gap-2">
            {[1, 2, 3, 4].map(s => (
              <span
                key={s}
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  s === step
                    ? 'bg-gold-gradient text-white'
                    : s < step
                    ? 'bg-emerald-500 text-white'
                    : 'bg-coffee-100 text-coffee-500'
                }`}
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        {/* STEP 1: SEGMENT SELECTOR */}
        {step === 1 && (
          <div className="space-y-4 animate-fade-in">
            <h4 className="text-xs font-bold text-coffee-800 uppercase tracking-wide">Adım 1: Hedef Kitle (Segment) Seçimi</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setSelectedSegment('all_customers')}
                className={`p-5 rounded-2xl border text-left flex flex-col items-start gap-3 transition-all ${
                  selectedSegment === 'all_customers'
                    ? 'border-gold bg-gold/5 ring-1 ring-gold'
                    : 'border-border-light bg-white hover:bg-coffee-50'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-gold/15 text-gold flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-coffee-950">Tüm Müşteriler</h5>
                  <p className="text-[10px] text-coffee-500 mt-1 leading-relaxed">Sistemde kayıtlı, silinmemiş tüm üyeler.</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedSegment('inactive_14_days')}
                className={`p-5 rounded-2xl border text-left flex flex-col items-start gap-3 transition-all ${
                  selectedSegment === 'inactive_14_days'
                    ? 'border-gold bg-gold/5 ring-1 ring-gold'
                    : 'border-border-light bg-white hover:bg-coffee-50'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-gold/15 text-gold flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-coffee-950">14+ Gündür Pasif Olanlar</h5>
                  <p className="text-[10px] text-coffee-500 mt-1 leading-relaxed">Son 14 gündür dükkanı ziyaret etmemiş üyeler.</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedSegment('no_rewards')}
                className={`p-5 rounded-2xl border text-left flex flex-col items-start gap-3 transition-all ${
                  selectedSegment === 'no_rewards'
                    ? 'border-gold bg-gold/5 ring-1 ring-gold'
                    : 'border-border-light bg-white hover:bg-coffee-50'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-gold/15 text-gold flex items-center justify-center">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-coffee-950">Hiç Ödül Almayanlar</h5>
                  <p className="text-[10px] text-coffee-500 mt-1 leading-relaxed">Kayıtlı olup henüz ödül eşiğine ulaşmamış üyeler.</p>
                </div>
              </button>
            </div>
            {selectedSegment && (
              <div className="bg-coffee-50 p-3 rounded-xl text-xs font-semibold text-coffee-700">
                Seçilen segmentteki tahmini üye sayısı: <span className="font-extrabold text-gold-dark">{targetCount} kişi</span>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: MESSAGE CREATOR */}
        {step === 2 && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold text-coffee-800 uppercase tracking-wide">Adım 2: Mesaj Metni</h4>
              
              <Dialog.Root open={isAiOpen} onOpenChange={setIsAiOpen}>
                <Dialog.Trigger className="bg-gold/10 text-gold-dark border border-gold/30 font-bold text-[10px] py-1.5 px-3 rounded-lg flex items-center gap-1.5 hover:bg-gold/20 transition-all uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  Claude AI Sihirbazı
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 bg-coffee-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <Dialog.Content className="w-full max-w-sm bg-coffee-50 rounded-2xl p-6 border border-border-gold/30 shadow-2xl focus:outline-none">
                      <Dialog.Title className="text-sm font-bold text-coffee-950 mb-1">
                        Claude AI Kampanya Üretici
                      </Dialog.Title>
                      <Dialog.Description className="text-xs text-coffee-500 mb-4">
                        Mesajın amacını ve tonunu seçin. Claude size en uygun pazarlama mesajını üretecektir.
                      </Dialog.Description>

                      <div className="space-y-4 mb-6">
                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">Kampanya Amacı</label>
                          <select
                            value={aiPurpose}
                            onChange={(e) => setAiPurpose(e.target.value)}
                            className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                          >
                            <option value="indirim">İndirim / Fırsat Kampanyası</option>
                            <option value="kutlama">Kutlama / Tebrik Mesajı</option>
                            <option value="hatırlatma">Hatırlatma / Özlem Mesajı</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">İletişim Tonu</label>
                          <select
                            value={aiTone}
                            onChange={(e) => setAiTone(e.target.value)}
                            className="w-full bg-white border border-border-light rounded-xl py-2 px-3 text-xs text-coffee-900 focus:outline-none"
                          >
                            <option value="samimi">Sıcak / Samimi</option>
                            <option value="özel">Özel / Ayrıcalıklı</option>
                            <option value="acil">Acele / Fırsat Kaçırma</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-border-light">
                        <Dialog.Close className="px-4 py-2 bg-white border border-border-light rounded-xl text-xs font-bold text-coffee-600 hover:bg-coffee-100 transition-all focus:outline-none">
                          Kapat
                        </Dialog.Close>
                        <button
                          type="button"
                          onClick={handleGenerateAiText}
                          disabled={isGenerating}
                          className="px-4 py-2 bg-gold-gradient text-white rounded-xl text-xs font-bold shadow hover:shadow-gold/25 transition-all focus:outline-none flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {isGenerating ? 'Üretiliyor...' : 'Metin Üret'}
                        </button>
                      </div>
                    </Dialog.Content>
                  </Dialog.Overlay>
                </Dialog.Portal>
              </Dialog.Root>
            </div>

            <div className="relative">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Göndermek istediğiniz kampanya veya duyuru mesajını buraya yazın..."
                rows={5}
                className="w-full bg-white border border-border-light rounded-xl p-4 text-xs text-coffee-900 placeholder-coffee-400 focus:border-gold focus:outline-none transition-all"
                maxLength={200}
              />
              <div className="absolute bottom-2.5 right-3 text-[10px] font-bold text-coffee-400">
                {message.length} / 200 karakter
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: CHANNEL SELECTOR */}
        {step === 3 && (
          <div className="space-y-4 animate-fade-in">
            <h4 className="text-xs font-bold text-coffee-800 uppercase tracking-wide">Adım 3: İletişim Kanalı</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setSelectedChannel('push')}
                className={`p-5 rounded-2xl border text-left flex flex-col items-start gap-3 transition-all ${
                  selectedChannel === 'push'
                    ? 'border-gold bg-gold/5 ring-1 ring-gold'
                    : 'border-border-light bg-white hover:bg-coffee-50'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-gold/15 text-gold flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-coffee-950">Push Bildirim</h5>
                  <p className="text-[10px] text-coffee-500 mt-1 leading-relaxed">Tarayıcı anlık bildirimleri (FCM).</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedChannel('whatsapp')}
                className={`p-5 rounded-2xl border text-left flex flex-col items-start gap-3 transition-all ${
                  selectedChannel === 'whatsapp'
                    ? 'border-gold bg-gold/5 ring-1 ring-gold'
                    : 'border-border-light bg-white hover:bg-coffee-50'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-gold/15 text-gold flex items-center justify-center">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-coffee-950">WhatsApp Mesajı</h5>
                  <p className="text-[10px] text-coffee-500 mt-1 leading-relaxed">Meta API üzerinden doğrudan WhatsApp.</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedChannel('email')}
                className={`p-5 rounded-2xl border text-left flex flex-col items-start gap-3 transition-all ${
                  selectedChannel === 'email'
                    ? 'border-gold bg-gold/5 ring-1 ring-gold'
                    : 'border-border-light bg-white hover:bg-coffee-50'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-gold/15 text-gold flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-coffee-950">E-posta Bülteni</h5>
                  <p className="text-[10px] text-coffee-500 mt-1 leading-relaxed">EmailJS aracılığıyla zengin e-posta.</p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: PREVIEW AND SEND */}
        {step === 4 && (
          <div className="space-y-4 animate-fade-in">
            <h4 className="text-xs font-bold text-coffee-800 uppercase tracking-wide">Adım 4: Önizleme ve Onay</h4>
            
            <div className="border border-border-gold/30 rounded-2xl bg-white/60 p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs pb-3 border-b border-border-light">
                <div>
                  <span className="text-coffee-500 font-medium">Hedef Segment:</span>
                  <p className="font-bold text-coffee-900 mt-0.5">{getSegmentLabel(selectedSegment)}</p>
                </div>
                <div>
                  <span className="text-coffee-500 font-medium">İletişim Kanalı:</span>
                  <p className="font-bold text-coffee-900 mt-0.5">{getChannelLabel(selectedChannel)}</p>
                </div>
                <div>
                  <span className="text-coffee-500 font-medium">Erişilecek Kişi:</span>
                  <p className="font-bold text-coffee-950 mt-0.5">{targetCount} Müşteri</p>
                </div>
              </div>

              <div>
                <span className="text-xs text-coffee-500 font-medium">Mesaj Önizleme:</span>
                <div className="bg-coffee-50 border border-border-light rounded-xl p-3.5 mt-1 text-xs text-coffee-850 italic">
                  "{message}"
                </div>
              </div>
            </div>

            <button
              onClick={handleSendCampaign}
              disabled={isSending}
              className="w-full bg-gold-gradient text-white font-bold py-3.5 px-6 rounded-xl shadow-lg hover:shadow-gold/35 active:scale-[0.98] transition-all text-xs tracking-wider uppercase flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              {isSending ? 'Kampanya Gönderiliyor...' : 'Kampanyayı Yayınla'}
            </button>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="flex justify-between items-center pt-4 border-t border-border-light">
          {step > 1 ? (
            <button
              onClick={() => setStep(prev => prev - 1)}
              className="flex items-center gap-1.5 text-xs font-bold text-coffee-600 hover:text-gold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Geri
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              onClick={() => setStep(prev => prev + 1)}
              disabled={
                (step === 1 && !selectedSegment) ||
                (step === 2 && !message) ||
                (step === 3 && !selectedChannel)
              }
              className="flex items-center gap-1.5 bg-coffee-950 text-white font-bold text-xs py-2 px-4 rounded-xl hover:bg-coffee-800 disabled:opacity-50 disabled:pointer-events-none transition-all"
            >
              İleri
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <div />
          )}
        </div>
      </div>

      {/* Campaigns History */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold text-coffee-950 uppercase tracking-widest">KAMPANYA GEÇMİŞİ</h3>
        
        <div className="w-full bg-white rounded-2xl border border-border-light overflow-hidden shadow-sm">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Gönderim Tarihi</th>
                <th>Mesaj Metni</th>
                <th>Segment</th>
                <th>Kanal</th>
                <th>Durum</th>
                <th className="text-right">Erişim</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingHistory ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 skeleton" />
                </tr>
              ) : campaigns.length > 0 ? (
                campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="text-xs font-semibold">{formatDate(toDate(c.createdAt))}</td>
                    <td className="text-xs text-coffee-850 font-medium" title={c.message}>
                      {truncate(c.message, 50)}
                    </td>
                    <td className="text-xs font-semibold text-coffee-600">
                      {getSegmentLabel(c.segment)}
                    </td>
                    <td className="text-xs font-semibold text-coffee-600">
                      {getChannelLabel(c.channel)}
                    </td>
                    <td>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        c.status === 'sent'
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/10'
                          : c.status === 'failed'
                          ? 'bg-red-500/10 text-red-500 border-red-500/10'
                          : 'bg-zinc-500/10 text-zinc-500 border-zinc-500/10'
                      }`}>
                        {c.status === 'sent' ? 'Gönderildi' : c.status === 'failed' ? 'Başarısız' : 'Taslak'}
                      </span>
                    </td>
                    <td className="text-right font-bold text-xs">{c.targetCount} kişi</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-coffee-400 font-medium">
                    Gönderilmiş kampanya kaydı bulunmuyor.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
