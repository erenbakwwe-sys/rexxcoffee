'use client';

import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Trophy, X, Clock } from 'lucide-react';
import { generateRewardCode, generateConfettiPieces } from '@/lib/utils';
import { db } from '@/lib/firebase';
import { collection, addDoc, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { Customer, Settings } from '@/lib/types';
import { useToast } from '@/components/ui/Toast';

interface RewardClaimProps {
  customer: Customer & { id: string };
  settings: Settings;
  onClose: () => void;
  onClaimed: () => void;
}

export default function RewardClaim({ customer, settings, onClose, onClaimed }: RewardClaimProps) {
  const { toast } = useToast();
  const [rewardCode, setRewardCode] = useState('');
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes in seconds
  const [isExpired, setIsExpired] = useState(false);
  const [confetti, setConfetti] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Generate code and save to firestore on mount
  const generateAndSaveCode = async () => {
    setIsLoading(true);
    setIsExpired(false);
    setTimeLeft(600);
    try {
      const code = generateRewardCode();
      const now = Timestamp.now();
      const expires = Timestamp.fromDate(new Date(now.toDate().getTime() + 10 * 60 * 1000)); // 10 minutes later

      const rewardCodeRef = await addDoc(collection(db, 'rewardCodes'), {
        code: code,
        customerId: customer.id,
        customerName: customer.name,
        rewardId: 'free_coffee',
        rewardTitle: settings.rewardDescription || 'Bedava Kahve ☕',
        createdAt: now,
        expiresAt: expires,
        isUsed: false,
      });

      setRewardCode(code);
      setConfetti(generateConfettiPieces(40));
      
      // Clear confetti after 4 seconds
      setTimeout(() => {
        setConfetti([]);
      }, 4000);

    } catch (error) {
      console.error('Error creating reward code:', error);
      toast({
        title: 'Hata',
        description: 'Ödül kodu oluşturulurken bir hata meydana geldi.',
        variant: 'error',
      });
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    generateAndSaveCode();
  }, []);

  // Timer logic
  useEffect(() => {
    if (timeLeft <= 0) {
      setIsExpired(true);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timeString = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  const timerPercentage = (timeLeft / 600) * 100;
  const isDanger = timeLeft < 60;

  return (
    <Dialog.Root open={true} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-coffee-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <Dialog.Content className="relative w-full max-w-md bg-coffee-50 glass-premium rounded-3xl p-8 flex flex-col items-center shadow-2xl border border-border-gold/30 focus:outline-none">
            
            {/* Confetti Elements */}
            {confetti.length > 0 && (
              <div className="confetti-container">
                {confetti.map((piece) => (
                  <div
                    key={piece.id}
                    className="confetti-piece"
                    style={{
                      left: piece.left,
                      width: piece.width,
                      height: piece.height,
                      animationDuration: piece.animationDuration,
                      animationDelay: piece.animationDelay,
                    }}
                  />
                ))}
              </div>
            )}

            <Dialog.Close className="absolute top-4 right-4 text-coffee-400 hover:text-coffee-700 transition-colors p-1 rounded-full hover:bg-coffee-100">
              <X className="w-5 h-5" />
            </Dialog.Close>

            <div className="w-16 h-16 bg-gold/10 rounded-full flex items-center justify-center border border-gold/30 animate-bounce-gentle mb-4">
              <Trophy className="w-8 h-8 text-gold" />
            </div>

            <Dialog.Title className="text-xl font-bold font-display text-coffee-950 text-center">
              Ödülünüz Hazır! 🎉
            </Dialog.Title>
            <Dialog.Description className="text-coffee-600 text-xs text-center mt-1 mb-6">
              Aşağıdaki 6 haneli kodu baristaya veya kasaya göstererek hediyenizi alabilirsiniz.
            </Dialog.Description>

            {isLoading ? (
              <div className="w-full h-24 skeleton mb-6" />
            ) : isExpired ? (
              <div className="text-center py-6 w-full">
                <p className="text-red-500 font-bold text-sm mb-4">Bu kodun süresi doldu.</p>
                <button
                  onClick={generateAndSaveCode}
                  className="bg-gold-gradient text-white font-bold py-3 px-6 rounded-xl text-xs uppercase tracking-wider shadow-md hover:shadow-lg active:scale-95 transition-all"
                >
                  Yeni Kod Oluştur
                </button>
              </div>
            ) : (
              <div className="w-full flex flex-col items-center">
                {/* Monospace Code Display */}
                <div className="w-full bg-white/60 border border-border-gold rounded-2xl py-6 flex items-center justify-center shadow-inner relative overflow-hidden mb-6">
                  <span className="reward-code select-all">
                    {rewardCode}
                  </span>
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gold-gradient animate-pulse" />
                </div>

                {/* Countdown timer */}
                <div className="w-full space-y-2 mb-6">
                  <div className="flex justify-between items-center text-xs font-semibold text-coffee-700">
                    <span className="flex items-center gap-1.5">
                      <Clock className={`w-4 h-4 ${isDanger ? 'text-red-500 animate-pulse' : 'text-gold'}`} />
                      Kalan Geçerlilik Süresi
                    </span>
                    <span className={`font-mono text-sm font-bold ${isDanger ? 'text-red-500 animate-pulse' : 'text-coffee-900'}`}>
                      {timeString}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-coffee-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-1000 rounded-full ${isDanger ? 'bg-red-500' : 'bg-gold-gradient'}`}
                      style={{ width: `${timerPercentage}%` }}
                    />
                  </div>
                </div>

                <div className="text-center text-[10px] text-coffee-400 font-medium">
                  Bu kod tek kullanımlıktır ve 10 dakika sonra geçerliliğini yitirecektir.
                </div>
              </div>
            )}
            
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
