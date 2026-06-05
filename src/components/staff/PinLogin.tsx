'use client';

import React, { useState, useEffect } from 'react';
import { Landmark, Delete } from 'lucide-react';
import { hashPin } from '@/lib/utils';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { useToast } from '@/components/ui/Toast';

interface PinLoginProps {
  onLogin: (staffId: string, staffName: string) => void;
}

export default function PinLogin({ onLogin }: PinLoginProps) {
  const { toast } = useToast();
  const [pin, setPin] = useState<string>('');
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4 && !isSubmitting) {
      setPin(prev => prev + num);
      setIsError(false);
    }
  };

  const handleDelete = () => {
    if (pin.length > 0 && !isSubmitting) {
      setPin(prev => prev.slice(0, -1));
      setIsError(false);
    }
  };

  const handleClear = () => {
    if (!isSubmitting) {
      setPin('');
      setIsError(false);
    }
  };

  useEffect(() => {
    if (pin.length === 4) {
      submitPin();
    }
  }, [pin]);

  const submitPin = async () => {
    setIsSubmitting(true);
    try {
      const hashed = await hashPin(pin);
      const staffRef = collection(db, 'staff');
      const q = query(staffRef, where('pin', '==', hashed), where('isActive', '==', true));
      const querySnap = await getDocs(q);

      if (!querySnap.empty) {
        const docSnap = querySnap.docs[0];
        const staffData = docSnap.data();
        
        toast({
          title: 'Giriş Başarılı',
          description: `Hoş geldiniz, ${staffData.name}`,
          variant: 'success',
        });
        
        onLogin(docSnap.id, staffData.name);
      } else {
        setIsError(true);
        toast({
          title: 'Hatalı PIN',
          description: 'Lütfen doğru şifreyi girdiğinizden emin olun.',
          variant: 'error',
        });
        setTimeout(() => {
          setPin('');
          setIsError(false);
        }, 600);
      }
    } catch (err) {
      console.error('PIN Login Error:', err);
      toast({
        title: 'Hata',
        description: 'Bağlantı kurulurken bir hata oluştu.',
        variant: 'error',
      });
      setPin('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 z-10">
      <div className="bokeh-bg">
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
      </div>

      <div className="w-full max-w-md glass-premium rounded-3xl p-8 flex flex-col items-center shadow-xl border border-border-gold/30">
        <div className="w-16 h-16 bg-gold/10 rounded-full flex items-center justify-center border border-gold/30 animate-float mb-4">
          <Landmark className="w-8 h-8 text-gold" />
        </div>

        <h1 className="text-2xl font-bold font-display text-coffee-950 text-center tracking-wide mb-1">
          Rexx Coffee
        </h1>
        <p className="text-coffee-600 text-xs text-center mb-8 tracking-wider font-semibold">
          PERSONEL GİRİŞİ
        </p>

        {/* PIN Dot Indicators */}
        <div className={`flex justify-center gap-5 mb-8 ${isError ? 'animate-shake' : ''}`}>
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className={`pin-dot ${index < pin.length ? 'filled' : ''}`}
            />
          ))}
        </div>

        {/* Keypad Layout Grid */}
        <div className="grid grid-cols-3 gap-4 w-full max-w-[280px] mx-auto">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              onClick={() => handleKeyPress(num)}
              disabled={isSubmitting}
              className="aspect-square bg-white/40 border border-border-light rounded-2xl flex items-center justify-center font-bold text-lg text-coffee-950 hover:bg-white active:scale-95 transition-all focus:outline-none"
            >
              {num}
            </button>
          ))}
          <button
            onClick={handleClear}
            disabled={isSubmitting}
            className="aspect-square rounded-2xl flex items-center justify-center text-xs font-bold text-coffee-500 hover:bg-coffee-100/30 active:scale-95 transition-all focus:outline-none"
          >
            TEMİZLE
          </button>
          <button
            onClick={() => handleKeyPress('0')}
            disabled={isSubmitting}
            className="aspect-square bg-white/40 border border-border-light rounded-2xl flex items-center justify-center font-bold text-lg text-coffee-950 hover:bg-white active:scale-95 transition-all focus:outline-none"
          >
            0
          </button>
          <button
            onClick={handleDelete}
            disabled={isSubmitting}
            className="aspect-square rounded-2xl flex items-center justify-center text-coffee-600 hover:bg-coffee-100/30 active:scale-95 transition-all focus:outline-none"
            title="Geri"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
