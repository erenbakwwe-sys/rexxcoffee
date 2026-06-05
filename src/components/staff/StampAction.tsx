'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, Plus, Trophy, CheckCircle, ArrowLeft, Landmark, Smartphone } from 'lucide-react';
import { Customer, Settings, DEFAULT_SETTINGS } from '@/lib/types';
import { normalizePhone, formatPhone, getStampGridCols } from '@/lib/utils';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, updateDoc, increment, addDoc, Timestamp } from 'firebase/firestore';
import { useToast } from '@/components/ui/Toast';
import { LaurelWreath } from '@/components/customer/StampCard';

interface StampActionProps {
  staffId: string;
  staffName: string;
}

export default function StampAction({ staffId, staffName }: StampActionProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [phase, setPhase] = useState<'search' | 'found' | 'success'>('search');
  const [customer, setCustomer] = useState<(Customer & { id: string }) | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRewardTriggered, setIsRewardTriggered] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isNfcSupported, setIsNfcSupported] = useState(false);
  const [isNfcScanning, setIsNfcScanning] = useState(false);

  useEffect(() => {
    setIsNfcSupported(typeof window !== 'undefined' && 'NDEFReader' in window);
  }, []);

  useEffect(() => {
    // Auto-focus search input on load
    if (phase === 'search' && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [phase]);

  // Load Settings
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const snap = await getDocs(collection(db, 'settings'));
        if (!snap.empty) {
          setSettings(snap.docs[0].data() as Settings);
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadSettings();
  }, []);

  const performNfcSearch = async (term: string) => {
    const cleanTerm = term.trim();
    if (!cleanTerm) return;

    let q;
    const isCardCode = cleanTerm.length === 6 && /^[a-zA-Z0-9]+$/.test(cleanTerm);

    if (isCardCode) {
      q = query(
        collection(db, 'customers'),
        where('cardCode', '==', cleanTerm.toUpperCase()),
        where('isDeleted', '==', false)
      );
    } else {
      const cleanPhone = normalizePhone(cleanTerm);
      if (cleanPhone.length < 10) return;
      q = query(
        collection(db, 'customers'),
        where('phone', '==', cleanPhone),
        where('isDeleted', '==', false)
      );
    }

    setIsSubmitting(true);
    try {
      const querySnap = await getDocs(q);
      if (!querySnap.empty) {
        const docSnap = querySnap.docs[0];
        setCustomer({ id: docSnap.id, ...docSnap.data() } as any);
        setPhase('found');
        toast({
          title: 'Kart Okundu',
          description: `${docSnap.data().name} başarıyla yüklendi.`,
          variant: 'success',
        });
      } else {
        toast({
          title: 'Hata',
          description: 'NFC kartındaki kod ile eşleşen müşteri bulunamadı.',
          variant: 'error',
        });
      }
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Müşteri sorgulanırken hata oluştu.',
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNfcScan = async () => {
    if (!isNfcSupported) return;
    setIsNfcScanning(true);
    try {
      // @ts-ignore
      const reader = new NDEFReader();
      await reader.scan();
      toast({
        title: 'NFC Aktif',
        description: 'Lütfen müşterinin telefonunu veya NFC kartını yaklaştırın.',
        variant: 'info',
      });
      // @ts-ignore
      reader.onreading = async (event: any) => {
        const decoder = new TextDecoder();
        for (const record of event.message.records) {
          const text = decoder.decode(record.data);
          if (text) {
            setSearchQuery(text);
            setIsNfcScanning(false);
            await performNfcSearch(text);
            break;
          }
        }
      };
      // @ts-ignore
      reader.onreadingerror = () => {
        toast({
          title: 'Hata',
          description: 'NFC etiketi okunamadı. Tekrar deneyin.',
          variant: 'error',
        });
        setIsNfcScanning(false);
      };
    } catch (err) {
      console.error('NFC error:', err);
      toast({
        title: 'NFC Hatası',
        description: 'NFC tarayıcı başlatılamadı veya izin verilmedi.',
        variant: 'error',
      });
      setIsNfcScanning(false);
    }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    const term = searchQuery.trim();
    if (!term) return;

    let q;
    // Check if input is a 6-character alphanumeric loyalty card code
    const isCardCode = term.length === 6 && /^[a-zA-Z0-9]+$/.test(term);

    if (isCardCode) {
      q = query(
        collection(db, 'customers'),
        where('cardCode', '==', term.toUpperCase()),
        where('isDeleted', '==', false)
      );
    } else {
      const cleanPhone = normalizePhone(term);
      if (cleanPhone.length < 10) {
        toast({
          title: 'Hata',
          description: 'Lütfen geçerli bir telefon numarası veya 6 haneli sadakat kodu girin.',
          variant: 'error',
        });
        return;
      }
      q = query(
        collection(db, 'customers'),
        where('phone', '==', cleanPhone),
        where('isDeleted', '==', false)
      );
    }

    setIsSubmitting(true);
    try {
      const querySnap = await getDocs(q);

      if (!querySnap.empty) {
        const docSnap = querySnap.docs[0];
        setCustomer({ id: docSnap.id, ...docSnap.data() } as any);
        setPhase('found');
      } else {
        toast({
          title: 'Müşteri Bulunamadı',
          description: isCardCode 
            ? 'Bu sadakat koduyla kayıtlı bir müşteri bulunmuyor.' 
            : 'Bu telefon numarasıyla kayıtlı bir müşteri bulunmuyor.',
          variant: 'error',
        });
      }
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Sorgulama esnasında bir hata oluştu.',
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGiveStamp = async () => {
    if (!customer) return;
    setIsSubmitting(true);

    const stampsRequired = settings.stampsRequired || 10;
    const nextStampValue = customer.stamps + 1;
    const willEarnReward = nextStampValue >= stampsRequired;
    setIsRewardTriggered(willEarnReward);

    try {
      // 1. Update Customer
      const customerDoc = doc(db, 'customers', customer.id);
      await updateDoc(customerDoc, {
        stamps: increment(1),
        totalVisits: increment(1),
        lastVisit: Timestamp.now(),
      });

      // 1b. Check if referral bonus should be awarded to the referrer (only on first stamp/visit)
      if (customer.referredBy && !customer.referredBonusPaid && (customer.totalVisits || 0) === 0) {
        try {
          const referralQuery = query(
            collection(db, 'customers'),
            where('referralCode', '==', customer.referredBy),
            where('isDeleted', '==', false)
          );
          const referralDocs = await getDocs(referralQuery);
          if (!referralDocs.empty) {
            const referrerDoc = referralDocs.docs[0];
            const referrerData = referrerDoc.data();
            
            // Increment referrer's stamps by settings.referralBonus
            const bonus = settings.referralBonus || 1;
            await updateDoc(doc(db, 'customers', referrerDoc.id), {
              stamps: increment(bonus),
              referralCount: increment(1),
            });

            // Log stamp log for the referrer
            await addDoc(collection(db, 'stampLogs'), {
              customerId: referrerDoc.id,
              customerName: referrerData.name,
              staffId: staffId,
              staffName: staffName,
              timestamp: Timestamp.now(),
              type: 'stamp',
              adminNote: `Davet ettiği arkadaşı ${customer.name} ilk siparişini verdiği için +${bonus} referans damgası eklendi.`
            });

            // Mark bonus as paid on current customer
            await updateDoc(customerDoc, {
              referredBonusPaid: true
            });

            // Send Twilio notification to referrer that they got a bonus stamp
            try {
              const settingsSnap = await getDocs(collection(db, 'settings'));
              const stampsRequiredSetting = settingsSnap.empty ? 10 : (settingsSnap.docs[0].data().stampsRequired || 10);
              const bonus = settings.referralBonus || 1;
              const referrerStamps = (referrerData.stamps || 0) + bonus;

              await fetch('/api/notifications/send', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'x-api-key': 'rexx-api-secret-key-2026'
                },
                body: JSON.stringify({
                  phone: referrerData.phone,
                  name: referrerData.name,
                  type: 'stamp',
                  stampsCount: referrerStamps,
                  stampsRequired: stampsRequiredSetting
                })
              });
            } catch (notifyErr) {
              console.error('Failed to notify referrer:', notifyErr);
            }
          }
        } catch (referralErr) {
          console.error('Error applying referral bonus:', referralErr);
        }
      }

      // 2. Update Staff Stats
      const staffDoc = doc(db, 'staff', staffId);
      await updateDoc(staffDoc, {
        totalStampsGiven: increment(1),
      });

      // 3. Log Stamp Action
      await addDoc(collection(db, 'stampLogs'), {
        customerId: customer.id,
        customerName: customer.name,
        staffId: staffId,
        staffName: staffName,
        timestamp: Timestamp.now(),
        type: 'stamp',
      });

      setPhase('success');

      // Send Twilio stamp notification
      try {
        await fetch('/api/notifications/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': 'rexx-api-secret-key-2026'
          },
          body: JSON.stringify({
            phone: customer.phone,
            name: customer.name,
            type: 'stamp',
            stampsCount: nextStampValue,
            stampsRequired: stampsRequired
          })
        });
      } catch (err) {
        console.error('Failed to send stamp notification:', err);
      }

      // Auto clear and reset to search after 2.5s
      setTimeout(() => {
        setSearchQuery('');
        setCustomer(null);
        setPhase('search');
      }, 2500);

    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Damga eklenirken bir hata meydana geldi.',
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const stampsRequired = settings.stampsRequired || 10;
  const gridCols = getStampGridCols(stampsRequired);

  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      {phase === 'search' && (
        <form onSubmit={handleSearch} className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-4">
          <div className="text-center pb-2">
            <h3 className="text-base font-bold font-display text-coffee-950">Müşteri Arama</h3>
            <p className="text-[11px] text-coffee-500">Müşterinin telefon numarasını veya 6 haneli sadakat kodunu girin.</p>
          </div>

          <div className="relative flex items-center">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Telefon No (05XX...) veya Sadakat Kodu (CRD123...)"
              className="w-full bg-white/50 border border-border-light rounded-xl py-3 px-4 text-coffee-900 placeholder-coffee-400 font-medium text-xs focus:bg-white focus:border-gold focus:outline-none transition-all"
              disabled={isSubmitting}
            />
          </div>

          {isNfcSupported && (
            <button
              type="button"
              onClick={handleNfcScan}
              disabled={isNfcScanning || isSubmitting}
              className={`w-full font-bold py-2.5 px-6 rounded-xl border text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-all ${
                isNfcScanning
                  ? 'bg-cyan-500/10 text-cyan-600 border-cyan-500/30 animate-pulse'
                  : 'bg-white border-border-light text-coffee-800 hover:bg-coffee-50'
              }`}
            >
              <Smartphone className="w-4 h-4 text-cyan-500" />
              {isNfcScanning ? 'Kart Dokundurun...' : 'NFC ile Temassız Oku'}
            </button>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !searchQuery.trim()}
            className="w-full bg-gold-gradient text-white font-bold py-3.5 px-6 rounded-xl shadow-lg hover:shadow-gold/35 transition-all text-xs tracking-wider uppercase flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            Müşteri Bul
          </button>
        </form>
      )}

      {phase === 'found' && customer && (
        <div className="space-y-4">
          {/* Back Action */}
          <button
            onClick={() => setPhase('search')}
            className="flex items-center gap-1.5 text-xs font-bold text-coffee-600 hover:text-gold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Geri Dön
          </button>

          {/* Customer info card */}
          <div className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-6">
            <div className="flex justify-between items-start pb-4 border-b border-border-light">
              <div>
                <h4 className="text-sm font-bold text-coffee-950">{customer.name}</h4>
                <p className="text-[11px] text-coffee-500 mt-0.5">{formatPhone(customer.phone)}</p>
              </div>
              <div className="bg-coffee-100 px-3 py-1 rounded-full text-[10px] font-bold text-coffee-700">
                {customer.stamps} / {stampsRequired} Damga
              </div>
            </div>

            {/* Stamp Slots Grid Preview */}
            <div
              className="grid gap-2"
              style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: stampsRequired }).map((_, index) => {
                const isStamped = index < customer.stamps;
                const isNext = index === customer.stamps;
                
                return (
                  <div key={index} className="aspect-square flex items-center justify-center relative">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center ${
                        isStamped 
                          ? 'stamp-active text-white' 
                          : isNext 
                          ? 'stamp-next text-gold bg-gold/5 flex items-center justify-center'
                          : 'stamp-inactive text-coffee-400'
                      }`}
                    >
                      {isNext ? (
                        <span className="text-xs font-bold animate-bounce-gentle">+1</span>
                      ) : (
                        <LaurelWreath className="w-5 h-5" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Reward Earn Warning */}
            {customer.stamps + 1 >= stampsRequired && (
              <div className="bg-gold/10 border border-border-gold/30 rounded-xl p-3 text-center text-xs font-bold text-gold-dark animate-pulse-gold">
                🎉 Bu damga ile müşteri ödül eşiğine ulaşıyor!
              </div>
            )}

            {/* Give Stamp Button */}
            <button
              onClick={handleGiveStamp}
              disabled={isSubmitting}
              className="w-full bg-gold-gradient text-white font-bold py-4 px-6 rounded-xl shadow-lg hover:shadow-gold/35 active:scale-[0.98] transition-all text-xs tracking-wider uppercase flex items-center justify-center gap-2 btn-shimmer"
            >
              <Plus className="w-4 h-4" />
              Damga Ver
            </button>
          </div>
        </div>
      )}

      {phase === 'success' && (
        <div className="fixed inset-0 bg-coffee-950/95 z-[100] flex flex-col items-center justify-center p-6 text-center animate-fade-in">
          {isRewardTriggered ? (
            <div className="space-y-4 animate-scale-in">
              <div className="w-24 h-24 bg-gold/25 border border-gold rounded-full flex items-center justify-center mx-auto shadow-2xl animate-pulse-gold">
                <Trophy className="w-12 h-12 text-gold animate-bounce-gentle" />
              </div>
              <h3 className="text-xl font-bold font-display text-gold">Tebrikler! 🎉</h3>
              <p className="text-sm text-coffee-200 px-6 max-w-sm mx-auto leading-relaxed">
                Müşteri {customer?.name} ödül kazanma eşiğine ulaştı! Hediye kahvesini kart ekranından talep edebilir.
              </p>
            </div>
          ) : (
            <div className="space-y-4 animate-scale-in">
              <div className="w-20 h-20 bg-emerald-500/20 border border-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-xl">
                <CheckCircle className="w-10 h-10 text-emerald-400" />
              </div>
              <h3 className="text-lg font-bold text-emerald-400">Damga Eklendi!</h3>
              <p className="text-xs text-coffee-300">
                Müşteriye 1 adet altın pul başarıyla yüklendi.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
