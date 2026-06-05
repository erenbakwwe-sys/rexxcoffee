'use client';

import React from 'react';
import { Customer } from '@/lib/types';
import { CreditCard } from 'lucide-react';

interface WalletPassesProps {
  customer: Customer;
}

export default function WalletPasses({ customer }: WalletPassesProps) {
  const handleAppleWallet = () => {
    window.location.href = `/api/passes/apple?phone=${customer.phone}`;
  };

  const handleGoogleWallet = () => {
    window.location.href = `/api/passes/google?phone=${customer.phone}`;
  };

  return (
    <div className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-border-light">
        <CreditCard className="w-5 h-5 text-gold" />
        <h3 className="text-xs font-bold text-coffee-950 uppercase tracking-wider">
          DİJİTAL CÜZDAN KARTLARI
        </h3>
      </div>
      <p className="text-[11px] text-coffee-500 leading-relaxed">
        Sadakat kartınızı telefonunuzun cüzdan uygulamasına ekleyerek internet bağlantınız olmasa bile dükkanda hızlıca kullanabilir, konum uyarıları alabilirsiniz.
      </p>

      <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
        {/* Apple Wallet Badge */}
        <button
          onClick={handleAppleWallet}
          className="h-10 hover:opacity-90 active:scale-[0.98] transition-all focus:outline-none flex items-center justify-center bg-black text-white px-4 py-2 rounded-lg border border-zinc-800"
          title="Apple Wallet'a Ekle"
        >
          <svg className="w-4 h-4 mr-2" viewBox="0 0 170 170" fill="currentColor">
            <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.34.13-9.13-1.92-14.37-6.15-3.24-2.64-7.14-7.22-11.72-13.73-8.48-12.02-14.7-25.96-18.66-41.83-3.89-15.67-5.84-30.56-5.84-44.68 0-16.58 3.96-30.13 11.88-40.64 7.9-10.51 17.66-15.82 29.27-15.96 4.96 0 10.29 1.45 15.96 4.34 5.67 2.89 9.9 4.34 12.69 4.34 2.22 0 6.18-1.35 11.88-4.06 5.71-2.71 10.87-4.06 15.5-4.06 11.5 0 20.9 3.51 28.2 10.52 7.3 7.01 11.75 16.03 13.35 27.06-13.62 6.52-22.7 15.35-27.27 26.51-4.57 11.16-4.22 23.15 1.05 35.96 5.37 12.83 13.63 21.05 24.8 24.64-2.4 6.22-5.46 12.04-9.2 17.47zM118.96 17.65c0 8.04-2.88 15.7-8.64 22.97-5.76 7.26-12.98 11.76-21.68 13.51-.76-7.85 2.14-15.66 8.7-23.42 6.56-7.76 14.1-12.55 22.62-14.37.76 1.01 1 2.12 1 3.31z" />
          </svg>
          <span className="text-[11px] font-bold tracking-tight">Apple Wallet</span>
        </button>

        {/* Google Wallet Badge */}
        <button
          onClick={handleGoogleWallet}
          className="h-10 hover:opacity-90 active:scale-[0.98] transition-all focus:outline-none flex items-center justify-center bg-black text-white px-4 py-2 rounded-lg border border-zinc-800"
          title="Google Wallet'a Ekle"
        >
          <svg className="w-5 h-5 mr-2" viewBox="0 0 48 48" fill="none">
            <path d="M40 12H8C5.79 12 4 13.79 4 16V32C4 34.21 5.79 36 8 36H40C42.21 36 44 34.21 44 32V16C44 13.79 42.21 12 40 12Z" fill="#212121" />
            <path d="M36 20H12C10.9 20 10 20.9 10 22V30C10 31.1 10.9 32 12 32H36C37.1 32 38 31.1 38 30V22C38 20.9 37.1 20 36 20Z" fill="#FFF" />
            <path d="M19 24.5C19 25.33 18.33 26 17.5 26C16.67 26 16 25.33 16 24.5C16 23.67 16.67 23 17.5 23C18.33 23 19 23.67 19 24.5Z" fill="#1565C0" />
            <path d="M32 24.5C32 25.33 31.33 26 30.5 26C29.67 26 29 25.33 29 24.5C29 23.67 29.67 23 30.5 23C31.33 23 32 23.67 32 24.5Z" fill="#1565C0" />
            <path d="M38 22H10V24H38V22Z" fill="#0D47A1" />
          </svg>
          <span className="text-[11px] font-bold tracking-tight">Google Wallet</span>
        </button>
      </div>
    </div>
  );
}
