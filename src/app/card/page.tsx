'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Landmark, LogOut } from 'lucide-react';
import PhoneLogin from '@/components/customer/PhoneLogin';
import CustomerRegister from '@/components/customer/CustomerRegister';
import StampCard from '@/components/customer/StampCard';
import RewardClaim from '@/components/customer/RewardClaim';
import ReviewPrompt from '@/components/customer/ReviewPrompt';
import ReferralSection from '@/components/customer/ReferralSection';
import PushBanner from '@/components/customer/PushBanner';
import { Customer, Settings, DEFAULT_SETTINGS } from '@/lib/types';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { useToast } from '@/components/ui/Toast';
import { generateReferralCode } from '@/lib/utils';
import WalletPasses from '@/components/customer/WalletPasses';

function CustomerCardContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<'loading' | 'phone' | 'register' | 'dashboard'>('loading');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [customer, setCustomer] = useState<(Customer & { id: string }) | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [showRewardModal, setShowRewardModal] = useState(false);
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);

  const prevStampsRef = useRef<number | null>(null);

  // Load Settings on Mount
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const settingsSnap = await getDocs(collection(db, 'settings'));
        if (!settingsSnap.empty) {
          setSettings(settingsSnap.docs[0].data() as Settings);
        }
      } catch (err) {
        console.error('Error fetching settings:', err);
      }
    };
    fetchSettings();
  }, []);

  // Check saved session on Mount
  useEffect(() => {
    const checkSession = async () => {
      const savedPhone = localStorage.getItem('rexx_customer_phone');
      if (savedPhone) {
        setPhoneNumber(savedPhone);
        const customersRef = collection(db, 'customers');
        const q = query(customersRef, where('phone', '==', savedPhone), where('isDeleted', '==', false));
        const querySnap = await getDocs(q);
        
        if (!querySnap.empty) {
          const docSnap = querySnap.docs[0];
          const data = docSnap.data() as Customer;
          
          // Self-healing migration: Generate cardCode for existing users if undefined
          if (!data.cardCode) {
            const newCardCode = generateReferralCode();
            await updateDoc(doc(db, 'customers', docSnap.id), {
              cardCode: newCardCode
            });
            data.cardCode = newCardCode;
          }

          setCustomer({ id: docSnap.id, ...data } as any);
          setPhase('dashboard');
        } else {
          localStorage.removeItem('rexx_customer_phone');
          setPhase('phone');
        }
      } else {
        setPhase('phone');
      }
    };
    checkSession();
  }, []);

  // Real-time Firestore subscription on customer document
  useEffect(() => {
    if (!customer?.id) return;

    const unsub = onSnapshot(doc(db, 'customers', customer.id), (docSnap) => {
      if (docSnap.exists() && !docSnap.data().isDeleted) {
        const updatedData = docSnap.data() as Customer;
        setCustomer({ id: docSnap.id, ...updatedData });
        
        // Show stamp increment toast
        if (prevStampsRef.current !== null && updatedData.stamps > prevStampsRef.current) {
          toast({
            title: 'Altın Pul Eklendi! 🏆',
            description: `Hesabınıza yeni bir pul eklendi. Toplam: ${updatedData.stamps} pul`,
            variant: 'success',
          });
        }
        prevStampsRef.current = updatedData.stamps;
      }
    });

    return () => unsub();
  }, [customer?.id]);

  const handleLogin = async (phone: string) => {
    setPhoneNumber(phone);
    setPhase('loading');
    try {
      const customersRef = collection(db, 'customers');
      const q = query(customersRef, where('phone', '==', phone), where('isDeleted', '==', false));
      const querySnap = await getDocs(q);

      if (!querySnap.empty) {
        const docSnap = querySnap.docs[0];
        setCustomer({ id: docSnap.id, ...docSnap.data() } as any);
        localStorage.setItem('rexx_customer_phone', phone);
        setPhase('dashboard');
      } else {
        setPhase('register');
      }
    } catch (err) {
      console.error('Login error:', err);
      toast({
        title: 'Hata',
        description: 'Giriş yapılırken bir hata oluştu.',
        variant: 'error',
      });
      setPhase('phone');
    }
  };

  const handleRegisterComplete = (newCustomer: Customer & { id: string }) => {
    setCustomer(newCustomer);
    setPhase('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('rexx_customer_phone');
    setCustomer(null);
    setPhoneNumber('');
    prevStampsRef.current = null;
    setPhase('phone');
  };

  const referralCode = searchParams.get('ref') || undefined;

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-coffee-gradient flex flex-col items-center justify-center p-4">
        <div className="w-20 h-20 bg-gold/10 rounded-full flex items-center justify-center border border-gold/30 animate-pulse mb-6">
          <Landmark className="w-10 h-10 text-gold" />
        </div>
        <div className="w-full max-w-md space-y-4">
          <div className="h-40 skeleton" />
          <div className="h-24 skeleton" />
        </div>
      </div>
    );
  }

  if (phase === 'phone') {
    return <PhoneLogin onLogin={handleLogin} />;
  }

  if (phase === 'register') {
    return (
      <CustomerRegister
        phone={phoneNumber}
        referralCode={referralCode}
        onRegister={handleRegisterComplete}
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-coffee-gradient pb-16 px-4 pt-6 z-10 max-w-md mx-auto flex flex-col">
      <div className="bokeh-bg">
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
      </div>

      {/* Header toolbar */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-2">
          <Landmark className="w-6 h-6 text-gold" />
          <span className="font-bold font-display text-coffee-950 text-sm tracking-wide">
            Rexx Coffee
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-coffee-800">
            Merhaba, {customer?.name.split(' ')[0]}
          </span>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg bg-white/60 border border-border-light text-coffee-500 hover:text-red-500 transition-colors"
            title="Çıkış Yap"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-6 flex-1">
        {/* Push notification invitation */}
        {customer && <PushBanner customer={customer} />}

        {/* Main Stamp Card */}
        {customer && (
          <StampCard
            customer={customer}
            settings={settings}
            onClaimReward={() => setShowRewardModal(true)}
          />
        )}

        {/* Digital Wallet Passes */}
        {customer && <WalletPasses customer={customer} />}

        {/* Review feedback request */}
        {showReviewPrompt && customer && (
          <ReviewPrompt
            customer={customer}
            settings={settings}
            onDismiss={() => setShowReviewPrompt(false)}
          />
        )}

        {/* Sharing info */}
        {customer && <ReferralSection customer={customer} bonusStamps={settings.referralBonus} />}
      </div>

      {/* Reward modal overlay */}
      {showRewardModal && customer && (
        <RewardClaim
          customer={customer}
          settings={settings}
          onClose={() => {
            setShowRewardModal(false);
            // Trigger rating feedback prompt
            setShowReviewPrompt(true);
          }}
          onClaimed={() => {
            setShowRewardModal(false);
          }}
        />
      )}
    </div>
  );
}

export default function CustomerCardPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-coffee-gradient flex flex-col items-center justify-center p-4">
        <div className="w-20 h-20 bg-gold/10 rounded-full flex items-center justify-center border border-gold/30 animate-pulse mb-6">
          <Landmark className="w-10 h-10 text-gold" />
        </div>
        <div className="w-full max-w-md space-y-4">
          <div className="h-40 skeleton" />
          <div className="h-24 skeleton" />
        </div>
      </div>
    }>
      <CustomerCardContent />
    </Suspense>
  );
}

