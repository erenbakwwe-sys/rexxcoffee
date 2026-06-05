'use client';

import React, { useState } from 'react';
import { Copy, Check, Share2, Gift } from 'lucide-react';
import { Customer } from '@/lib/types';
import { useToast } from '@/components/ui/Toast';

interface ReferralSectionProps {
  customer: Customer;
  bonusStamps?: number;
}

export default function ReferralSection({ customer, bonusStamps = 2 }: ReferralSectionProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const referralCode = customer.referralCode || '------';
  const getReferralUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/card?ref=${referralCode}`;
    }
    return '';
  };

  const handleCopy = async () => {
    const url = getReferralUrl();
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast({
        title: 'Kopyalandı',
        description: 'Referans linki panoya kopyalandı.',
        variant: 'success',
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
      toast({
        title: 'Hata',
        description: 'Link kopyalanamadı.',
        variant: 'error',
      });
    }
  };

  const handleShare = async () => {
    const url = getReferralUrl();
    if (!url) return;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Rexx Coffee Sadakat Kartı',
          text: 'Rexx Coffee sadakat programına katıl, ilk kahvenden itibaren hediye kazanmaya başla!',
          url: url,
        });
      } catch (err) {
        // Ignored or user cancelled
        console.log('Share result:', err);
      }
    } else {
      // Fallback to copy
      handleCopy();
    }
  };

  const shareSupported = typeof navigator !== 'undefined' && !!navigator.share;

  return (
    <div className="w-full glass-premium rounded-3xl p-6 shadow-xl border border-border-gold/30 ring-1 ring-gold/20 bg-gold/[0.02] relative overflow-hidden">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gold/15 rounded-full flex items-center justify-center border border-gold/30 animate-pulse-gold">
          <Gift className="w-5 h-5 text-gold" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold font-display text-coffee-950">
            Arkadaşını Davet Et, Damga Kazan! 🎁
          </h3>
          <p className="text-[11px] text-coffee-600 font-semibold mt-0.5">
            Davet ettiğin arkadaşın ilk siparişini verdiğinde <span className="text-gold-dark font-extrabold">+{bonusStamps} Damga</span> kazan!
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Referral URL box */}
        <div className="flex items-center bg-white/60 border border-border-light rounded-xl overflow-hidden p-1">
          <div className="flex-1 px-3 text-[11px] font-mono text-coffee-600 truncate select-all">
            {getReferralUrl()}
          </div>
          
          <button
            onClick={handleCopy}
            className="p-2.5 text-coffee-500 hover:text-gold hover:bg-coffee-100 rounded-lg transition-colors flex-shrink-0"
            title="Link Kopyala"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
          </button>
          
          {shareSupported && (
            <button
              onClick={handleShare}
              className="p-2.5 text-coffee-500 hover:text-gold hover:bg-coffee-100 rounded-lg transition-colors flex-shrink-0 border-l border-border-light"
              title="Paylaş"
            >
              <Share2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Info stats */}
        <div className="bg-coffee-100/30 rounded-xl p-3 border border-border-light/40 text-center text-xs text-coffee-700">
          Bugüne kadar <span className="font-bold text-coffee-900">{customer.referralCount || 0}</span> kişi davet ettiniz.
        </div>
      </div>
    </div>
  );
}
