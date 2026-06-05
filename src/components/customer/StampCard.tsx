'use client';

import React from 'react';
import { Gift, TrendingUp, Users } from 'lucide-react';
import { Customer, Settings } from '@/lib/types';
import { getStampGridCols } from '@/lib/utils';

interface StampCardProps {
  customer: Customer;
  settings: Settings;
  onClaimReward: () => void;
}

export function LaurelWreath({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="currentColor">
      {/* Laurel leaves SVG path */}
      <path d="M 50,85 C 40,85 25,70 20,50 C 18,40 20,30 25,20 C 22,25 21,32 23,38 C 25,44 30,50 35,55 C 38,58 42,60 45,63 C 48,65 50,68 50,72 M 50,85 C 60,85 75,70 80,50 C 82,40 80,30 75,20 C 78,25 79,32 77,38 C 75,44 70,50 65,55 C 62,58 58,60 55,63 C 52,65 50,68 50,72" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <path d="M 24,24 C 20,28 17,35 18,41 C 19,45 22,48 26,45 C 29,43 30,37 28,32 C 27,30 25,28 24,24 Z" />
      <path d="M 32,38 C 28,42 26,49 28,54 C 29,58 33,60 37,56 C 40,53 41,47 38,42 C 37,40 35,38 32,38 Z" />
      <path d="M 40,52 C 37,56 35,63 38,67 C 40,71 44,72 47,68 C 49,64 49,58 46,54 C 44,52 42,52 40,52 Z" />
      
      <path d="M 76,24 C 80,28 83,35 82,41 C 81,45 78,48 74,45 C 71,43 70,37 72,32 C 73,30 75,28 76,24 Z" />
      <path d="M 68,38 C 72,42 74,49 72,54 C 71,58 67,60 63,56 C 60,53 59,47 62,42 C 63,40 65,38 68,38 Z" />
      <path d="M 60,52 C 63,56 65,63 62,67 C 60,71 56,72 53,68 C 51,64 51,58 54,54 C 56,52 58,52 60,52 Z" />
      
      <circle cx="50" cy="85" r="3" />
    </svg>
  );
}

export default function StampCard({ customer, settings, onClaimReward }: StampCardProps) {
  const stampsRequired = settings.stampsRequired || 10;
  const currentStamps = customer.stamps || 0;
  const progressPercent = Math.min(100, (currentStamps / stampsRequired) * 100);
  const gridCols = getStampGridCols(stampsRequired);

  // Generate list of items to render
  const stampSlots = Array.from({ length: stampsRequired }, (_, index) => {
    const isStamped = index < currentStamps;
    const isNext = index === currentStamps;

    return (
      <div
        key={index}
        className="flex flex-col items-center justify-center aspect-square relative"
        style={{
          animationDelay: isStamped ? `${index * 80}ms` : '0ms',
        }}
      >
        <div
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
            isStamped
              ? 'stamp-active text-white animate-stamp-pop'
              : isNext && currentStamps < stampsRequired
              ? 'stamp-next text-gold bg-gold/5'
              : 'stamp-inactive text-coffee-400'
          }`}
        >
          <LaurelWreath className="w-7 h-7" />
        </div>
        <span className="text-[9px] font-bold text-coffee-500 mt-1">{index + 1}</span>
      </div>
    );
  });

  const canClaim = currentStamps >= stampsRequired;

  return (
    <div className={`w-full glass-premium-gold rounded-3xl p-6 shadow-xl relative overflow-hidden transition-all duration-300 ${
      canClaim ? 'ring-2 ring-gold/50 shadow-gold/20' : ''
    }`}>
      {/* Card Shimmer / Glow decoration if can claim */}
      {canClaim && (
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full animate-shimmer pointer-events-none" />
      )}

      {/* Header */}
      <div className="flex justify-between items-start mb-6 border-b border-border-light pb-4 perforated-edge">
        <div>
          <h3 className="text-lg font-bold font-display text-coffee-950">
            {settings.businessName || 'Rexx Coffee'}
          </h3>
          <p className="text-xs text-coffee-500 font-medium">
            Her Kahvede Bir Pul, 10 Pulda Bir Hediye!
          </p>
          <div className="text-[10px] font-bold text-gold-dark mt-1.5 bg-gold/10 px-2.5 py-0.5 rounded border border-gold/25 w-fit uppercase tracking-wider">
            Sadakat Kodu: {customer.cardCode || '------'}
          </div>
        </div>
        <div className="bg-gold-gradient text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-md">
          {currentStamps} / {stampsRequired}
        </div>
      </div>

      {/* Grid containing stamps */}
      <div
        className="grid gap-3 mb-6"
        style={{
          gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
        }}
      >
        {stampSlots}
      </div>

      {/* Progress slider */}
      <div className="space-y-2 mb-6">
        <div className="flex justify-between text-[10px] font-bold text-coffee-600 uppercase tracking-wide">
          <span>İlerleme Durumu</span>
          <span>%{Math.round(progressPercent)}</span>
        </div>
        <div className="w-full h-2 bg-coffee-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gold-gradient transition-all duration-500 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-2 border-t border-border-light pt-4 text-center text-coffee-800">
        <div className="flex flex-col items-center">
          <TrendingUp className="w-4 h-4 text-gold mb-1" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-coffee-500">Ziyaret</span>
          <span className="text-sm font-bold text-coffee-900">{customer.totalVisits || 0}</span>
        </div>
        <div className="flex flex-col items-center border-x border-border-light">
          <Gift className="w-4 h-4 text-gold mb-1" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-coffee-500">Ödüller</span>
          <span className="text-sm font-bold text-coffee-900">{customer.rewardsClaimed || 0}</span>
        </div>
        <div className="flex flex-col items-center">
          <Users className="w-4 h-4 text-gold mb-1" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-coffee-500">Referans</span>
          <span className="text-sm font-bold text-coffee-900">{customer.referralCount || 0}</span>
        </div>
      </div>

      {/* Claim Button */}
      {canClaim && (
        <div className="mt-6">
          <button
            onClick={onClaimReward}
            className="w-full bg-gold-gradient hover:bg-gold text-white font-bold py-3.5 px-6 rounded-xl shadow-lg shadow-gold/20 hover:shadow-gold/45 active:scale-[0.98] transition-all text-center text-sm uppercase tracking-wider animate-pulse-gold btn-shimmer"
          >
            Ödülünü Talep Et! 🎉
          </button>
        </div>
      )}
    </div>
  );
}
