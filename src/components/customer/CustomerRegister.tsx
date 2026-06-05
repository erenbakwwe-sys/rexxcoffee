'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Shield, Lock, Heart } from 'lucide-react';
import { customerRegisterSchema, Customer } from '@/lib/types';
import { generateReferralCode, formatPhone } from '@/lib/utils';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, setDoc, addDoc, updateDoc, increment, Timestamp } from 'firebase/firestore';
import { useToast } from '@/components/ui/Toast';

interface CustomerRegisterProps {
  phone: string;
  referralCode?: string;
  onRegister: (customer: Customer & { id: string }) => void;
}

export default function CustomerRegister({ phone, referralCode = '', onRegister }: CustomerRegisterProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(customerRegisterSchema),
    defaultValues: {
      name: '',
      phone: formatPhone(phone),
      email: '',
      birthday: '',
      referralCode: referralCode || '',
    },
  });

  useEffect(() => {
    if (referralCode) {
      setValue('referralCode', referralCode);
    }
  }, [referralCode, setValue]);

  const onSubmit = async (data: any) => {
    setIsSubmitting(true);
    try {
      const customersRef = collection(db, 'customers');
      
      // Double check if customer already exists (to prevent concurrent duplicates)
      const q = query(customersRef, where('phone', '==', phone), where('isDeleted', '==', false));
      const existingQuery = await getDocs(q);
      
      if (!existingQuery.empty) {
        const docSnap = existingQuery.docs[0];
        toast({
          title: 'Bilgi',
          description: 'Bu telefon numarası ile kayıtlı bir kullanıcı zaten mevcut.',
          variant: 'info',
        });
        onRegister({ id: docSnap.id, ...docSnap.data() } as any);
        return;
      }

      const refCode = generateReferralCode();
      const cardCode = generateReferralCode();
      const birthdayTimestamp = data.birthday ? Timestamp.fromDate(new Date(data.birthday)) : null;

      const newCustomerData: Omit<Customer, 'id'> = {
        name: data.name,
        phone: phone,
        email: data.email,
        stamps: 0,
        totalVisits: 0,
        lastVisit: null,
        rewardsClaimed: 0,
        birthday: birthdayTimestamp,
        referralCode: refCode,
        cardCode: cardCode,
        referredBy: data.referralCode || '',
        referralCount: 0,
        referredBonusPaid: false,
        pushEnabled: false,
        isDeleted: false,
        createdAt: Timestamp.now(),
      };

      // Add to Firestore
      const newDocRef = await addDoc(customersRef, newCustomerData);

      localStorage.setItem('rexx_customer_phone', phone);

      // Send Twilio welcome notification
      try {
        await fetch('/api/notifications/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': 'rexx-api-secret-key-2026'
          },
          body: JSON.stringify({
            phone: phone,
            name: data.name,
            type: 'welcome'
          })
        });
      } catch (err) {
        console.error('Failed to send welcome notification:', err);
      }
      
      toast({
        title: 'Kayıt Başarılı',
        description: 'Sadakat kartınız başarıyla oluşturuldu.',
        variant: 'success',
      });

      onRegister({ id: newDocRef.id, ...newCustomerData } as any);
    } catch (error) {
      console.error('Registration error:', error);
      toast({
        title: 'Hata',
        description: 'Kayıt esnasında bir sorun oluştu. Lütfen tekrar deneyin.',
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[90vh] flex flex-col items-center justify-center px-4 py-8 z-10">
      <div className="bokeh-bg">
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
      </div>

      <div className="w-full max-w-md glass-premium rounded-3xl p-8 flex flex-col shadow-xl border border-border-gold/30">
        <h2 className="text-2xl font-bold font-display text-coffee-950 mb-2 text-center">
          Kayıt Ol
        </h2>
        <p className="text-coffee-500 text-xs text-center mb-6">
          Sadakat kartınızı oluşturun ve ödüllerinizi kazanmaya başlayın.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
              Ad Soyad
            </label>
            <input
              type="text"
              {...register('name')}
              placeholder="Adınız ve Soyadınız"
              className="w-full bg-white/50 border border-border-light rounded-xl py-2.5 px-4 text-coffee-900 placeholder-coffee-400 font-medium text-sm focus:bg-white focus:border-gold focus:outline-none transition-all"
            />
            {errors.name && (
              <span className="text-[11px] text-red-500 font-semibold">{errors.name.message as string}</span>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
              Telefon Numarası
            </label>
            <input
              type="text"
              readOnly
              {...register('phone')}
              className="w-full bg-coffee-100/50 border border-border-light rounded-xl py-2.5 px-4 text-coffee-500 font-medium text-sm focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
              E-posta Adresi
            </label>
            <input
              type="email"
              {...register('email')}
              placeholder="örnek@eposta.com"
              className="w-full bg-white/50 border border-border-light rounded-xl py-2.5 px-4 text-coffee-900 placeholder-coffee-400 font-medium text-sm focus:bg-white focus:border-gold focus:outline-none transition-all"
            />
            {errors.email && (
              <span className="text-[11px] text-red-500 font-semibold">{errors.email.message as string}</span>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
              Doğum Günü <span className="text-coffee-400 font-normal">(Opsiyonel)</span>
            </label>
            <input
              type="date"
              {...register('birthday')}
              className="w-full bg-white/50 border border-border-light rounded-xl py-2.5 px-4 text-coffee-900 placeholder-coffee-400 font-medium text-sm focus:bg-white focus:border-gold focus:outline-none transition-all"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
              Referans Kodu <span className="text-coffee-400 font-normal">(Opsiyonel)</span>
            </label>
            <input
              type="text"
              {...register('referralCode')}
              placeholder="Varsa referans kodu girin"
              className="w-full bg-white/50 border border-border-light rounded-xl py-2.5 px-4 text-coffee-900 placeholder-coffee-400 font-medium text-sm focus:bg-white focus:border-gold focus:outline-none transition-all uppercase"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gold-gradient text-white font-bold py-3 px-6 rounded-xl shadow-lg shadow-gold/25 hover:shadow-gold/45 active:scale-[0.98] transition-all btn-shimmer disabled:opacity-50 disabled:pointer-events-none text-center block text-sm tracking-wider uppercase mt-4"
          >
            {isSubmitting ? 'Kartınız Hazırlanıyor...' : 'Kartımı Oluştur'}
          </button>
        </form>

        {/* Kutsal Güven Anlaşması Trust Badge */}
        <div className="mt-8 pt-6 border-t border-border-light">
          <h4 className="text-xs font-bold font-display text-gold-dark uppercase tracking-widest text-center mb-3">
            🏛️ KUTSAL GÜVEN ANLAŞMASI
          </h4>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="flex flex-col items-center">
              <Shield className="w-5 h-5 text-gold mb-1" />
              <span className="text-[9px] font-bold text-coffee-800">Sıfır Spam</span>
            </div>
            <div className="flex flex-col items-center">
              <Lock className="w-5 h-5 text-gold mb-1" />
              <span className="text-[9px] font-bold text-coffee-800">Üstün Güvenlik</span>
            </div>
            <div className="flex flex-col items-center">
              <Heart className="w-5 h-5 text-gold mb-1" />
              <span className="text-[9px] font-bold text-coffee-800">Adil Kullanım</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
