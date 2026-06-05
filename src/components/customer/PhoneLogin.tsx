'use client';

import React, { useState } from 'react';
import { Landmark } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { normalizePhone } from '@/lib/utils';

interface PhoneLoginProps {
  onLogin: (phone: string) => void;
  isLoading?: boolean;
}

export default function PhoneLogin({ onLogin, isLoading = false }: PhoneLoginProps) {
  const [phone, setPhone] = useState('');
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length < 10) {
      toast({
        title: 'Hata',
        description: 'Lütfen geçerli bir telefon numarası giriniz.',
        variant: 'error',
      });
      return;
    }
    onLogin(cleanPhone);
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let input = e.target.value.replace(/\D/g, '');
    if (input.startsWith('0')) {
      input = input.substring(1);
    }
    if (input.length > 10) {
      input = input.substring(0, 10);
    }
    
    // Format: 05XX XXX XX XX
    let formatted = '';
    if (input.length > 0) {
      formatted += '05' + input.substring(1, 3);
    }
    if (input.length >= 3) {
      formatted += ' ' + input.substring(3, 6);
    }
    if (input.length >= 6) {
      formatted += ' ' + input.substring(6, 8);
    }
    if (input.length >= 8) {
      formatted += ' ' + input.substring(8, 10);
    }
    
    setPhone(input ? formatted : '');
  };

  return (
    <div className="relative min-h-[90vh] flex flex-col items-center justify-center px-4 py-8 z-10">
      <div className="bokeh-bg">
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
      </div>

      <div className="w-full max-w-md glass-premium rounded-3xl p-8 flex flex-col items-center shadow-xl border border-border-gold/30">
        <div className="w-20 h-20 bg-gold/10 rounded-full flex items-center justify-center border border-gold/30 animate-float mb-6">
          <Landmark className="w-10 h-10 text-gold" />
        </div>

        <h1 className="text-3xl font-bold font-display text-coffee-950 text-center tracking-wide mb-2">
          Rexx Coffee
        </h1>
        <p className="text-coffee-600 text-sm text-center mb-8 tracking-wider font-semibold">
          PREMIUM SADAKAT PROGRAMI
        </p>

        <form onSubmit={handleSubmit} className="w-full space-y-6">
          <div className="space-y-2">
            <label htmlFor="phone" className="block text-xs font-bold uppercase tracking-wider text-coffee-700">
              Telefon Numaranız
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-coffee-500 font-medium text-sm flex items-center gap-1 border-r border-border-light pr-2 select-none">
                🇹🇷 +90
              </span>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={handlePhoneChange}
                placeholder="05XX XXX XX XX"
                className="w-full bg-white/50 border border-border-light rounded-xl py-3.5 pl-20 pr-4 text-coffee-900 placeholder-coffee-400 font-medium text-sm focus:bg-white focus:border-gold focus:outline-none transition-all"
                disabled={isLoading}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || !phone}
            className="w-full bg-gold-gradient text-white font-bold py-4 px-6 rounded-xl shadow-lg shadow-gold/25 hover:shadow-gold/45 active:scale-[0.98] transition-all btn-shimmer disabled:opacity-50 disabled:pointer-events-none text-center block text-sm tracking-wider uppercase"
          >
            {isLoading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
          </button>
        </form>
      </div>
    </div>
  );
}
