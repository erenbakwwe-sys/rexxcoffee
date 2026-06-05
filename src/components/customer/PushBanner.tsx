'use client';

import React, { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Customer } from '@/lib/types';
import { db } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/components/ui/Toast';

interface PushBannerProps {
  customer: Customer & { id: string };
}

export default function PushBanner({ customer }: PushBannerProps) {
  const { toast } = useToast();
  const [isVisible, setIsVisible] = useState(!customer.pushEnabled);

  const handleGrantPermission = async () => {
    try {
      // Simulate/request notification permissions
      if ('Notification' in window) {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          // Update status in Firestore
          await updateDoc(doc(db, 'customers', customer.id), {
            pushEnabled: true,
          });
          setIsVisible(false);
          toast({
            title: 'Başarılı',
            description: 'Bildirimler başarıyla aktif edildi.',
            variant: 'success',
          });
          return;
        }
      }
      
      // Fallback update
      await updateDoc(doc(db, 'customers', customer.id), {
        pushEnabled: true,
      });
      setIsVisible(false);
      toast({
        title: 'Bildirimler Açıldı',
        description: 'Kampanya bildirimleri aktif edildi.',
        variant: 'success',
      });
    } catch (err) {
      console.error('Push error:', err);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="w-full bg-gold/5 border border-border-gold/30 rounded-2xl p-4 flex items-start justify-between gap-3 animate-slide-up relative overflow-hidden">
      <div className="flex-shrink-0 mt-0.5">
        <Bell className="w-5 h-5 text-gold animate-bounce-gentle" />
      </div>
      
      <div className="flex-1 min-w-0">
        <h4 className="text-xs font-bold text-coffee-950 uppercase tracking-wider">
          Kampanyaları Kaçırma! 🔔
        </h4>
        <p className="text-[11px] text-coffee-600 mt-0.5 leading-relaxed">
          Sürpriz ikramlardan ve anlık indirimlerden haberdar olmak için bildirim izinlerini aktif et.
        </p>
        <button
          onClick={handleGrantPermission}
          className="bg-gold-gradient text-white font-bold text-[10px] px-3.5 py-1.5 rounded-lg shadow mt-2.5 uppercase tracking-wider inline-block hover:shadow-md active:scale-95 transition-all btn-shimmer"
        >
          İzin Ver
        </button>
      </div>

      <button
        onClick={() => setIsVisible(false)}
        className="flex-shrink-0 text-coffee-400 hover:text-coffee-600 transition-colors p-1"
        aria-label="Kapat"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
