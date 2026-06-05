'use client';

import React, { useState } from 'react';
import { Star, CheckCircle } from 'lucide-react';
import { Customer, Settings } from '@/lib/types';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { useToast } from '@/components/ui/Toast';

interface ReviewPromptProps {
  customer: Customer & { id: string };
  settings: Settings;
  onDismiss: () => void;
}

const RATING_LABELS = ['', 'Kötü 😞', 'Fena değil 😐', 'İyi 🙂', 'Çok iyi 😊', 'Mükemmel! 🤩'];

export default function ReviewPrompt({ customer, settings, onDismiss }: ReviewPromptProps) {
  const { toast } = useToast();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleStarClick = async (selectedRating: number) => {
    setRating(selectedRating);
    
    // SMART LOGIC:
    // 4-5 stars redirects to Google Maps URL immediately or prompts user
    if (selectedRating >= 4) {
      setIsSubmitting(true);
      try {
        // Log rating first
        await addDoc(collection(db, 'feedback'), {
          customerId: customer.id,
          customerName: customer.name,
          customerPhone: customer.phone,
          rating: selectedRating,
          message: 'Google Yorum Yönlendirmesi',
          isRead: false,
          createdAt: Timestamp.now(),
        });
        
        setIsSubmitted(true);
        
        // Wait 1.5s for success animation, then redirect
        setTimeout(() => {
          if (settings.googleMapsUrl) {
            window.open(settings.googleMapsUrl, '_blank');
          } else {
            toast({
              title: 'Teşekkürler!',
              description: 'Geri bildiriminiz bizim için çok değerli.',
              variant: 'success',
            });
          }
          onDismiss();
        }, 1500);
      } catch (err) {
        console.error('Error submitting positive rating:', err);
        onDismiss();
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) return;

    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'feedback'), {
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        rating: rating,
        message: message,
        isRead: false,
        createdAt: Timestamp.now(),
      });

      setIsSubmitted(true);
      setTimeout(() => {
        onDismiss();
      }, 1500);
    } catch (error) {
      console.error('Error submitting feedback:', error);
      toast({
        title: 'Hata',
        description: 'Geri bildirim gönderilemedi. Lütfen tekrar deneyin.',
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full glass-premium rounded-3xl p-6 shadow-xl border border-border-gold/30 text-center relative overflow-hidden transition-all duration-300">
      {isSubmitted ? (
        <div className="py-8 flex flex-col items-center justify-center space-y-4 animate-fade-in">
          <CheckCircle className="w-16 h-16 text-emerald-500 animate-bounce-gentle" />
          <h4 className="text-lg font-bold font-display text-coffee-950">
            Değerli Görüşleriniz İçin Teşekkür Ederiz!
          </h4>
          <p className="text-xs text-coffee-500 px-4">
            {rating >= 4 
              ? 'Google Haritalar\'a yönlendiriliyorsunuz. Puanınız bizim için çok kıymetli!' 
              : 'Görüşleriniz yöneticilerimize iletildi. Kendimizi geliştirmek için çalışıyoruz.'
            }
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <h3 className="text-base font-bold font-display text-coffee-950">
            Bizi Değerlendirin 🌟
          </h3>
          <p className="text-xs text-coffee-500">
            Deneyiminizi 5 yıldız üzerinden değerlendirerek daha iyi hizmet vermemize katkıda bulunun.
          </p>

          {/* Stars container */}
          <div className="flex flex-col items-center space-y-2 py-2">
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const isFilled = hoverRating ? star <= hoverRating : star <= rating;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleStarClick(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    disabled={isSubmitting}
                    className="p-1 transition-transform active:scale-90 duration-150 hover:scale-110"
                  >
                    <Star
                      className={`w-8 h-8 ${
                        isFilled ? 'text-gold fill-gold' : 'text-coffee-300'
                      } transition-colors`}
                    />
                  </button>
                );
              })}
            </div>
            {/* Label based on hover or selected rating */}
            <span className="text-xs font-bold text-gold h-5">
              {RATING_LABELS[hoverRating || rating] || 'Lütfen Seçim Yapın'}
            </span>
          </div>

          {/* Internal feedback form if 1-3 stars */}
          {rating > 0 && rating <= 3 && (
            <form onSubmit={handleFeedbackSubmit} className="space-y-3 pt-2 text-left animate-slide-up">
              <label htmlFor="feedback-msg" className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
                Geri Bildiriminiz (Dahili olarak iletilecektir)
              </label>
              <textarea
                id="feedback-msg"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Deneyiminizi nasıl iyileştirebiliriz?"
                rows={3}
                className="w-full bg-white/50 border border-border-light rounded-xl p-3 text-coffee-900 placeholder-coffee-400 font-medium text-xs focus:bg-white focus:border-gold focus:outline-none transition-all"
                required
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-gold-gradient text-white font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider shadow hover:shadow-md active:scale-95 transition-all"
              >
                Geri Bildirim Gönder
              </button>
            </form>
          )}

          {/* Skip button */}
          {!isSubmitting && rating === 0 && (
            <button
              onClick={onDismiss}
              className="text-xs font-semibold text-coffee-400 hover:text-coffee-600 transition-colors uppercase tracking-wider mt-2 block mx-auto"
            >
              Şimdi Değil
            </button>
          )}
        </div>
      )}
    </div>
  );
}
