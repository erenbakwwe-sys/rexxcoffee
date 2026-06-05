'use client';

import React, { useState, useRef, useEffect } from 'react';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

interface RewardVerifyProps {
  staffId: string;
  staffName: string;
}

export default function RewardVerify({ staffId, staffName }: RewardVerifyProps) {
  const { toast } = useToast();
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [phase, setPhase] = useState<'input' | 'verifying' | 'success' | 'error'>('input');
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedDetails, setVerifiedDetails] = useState<{ customerName: string; rewardTitle: string } | null>(null);

  const inputRefs = useRef<HTMLInputElement[]>([]);

  useEffect(() => {
    // Focus first input box on load
    if (phase === 'input') {
      inputRefs.current[0]?.focus();
    }
  }, [phase]);

  const handleChange = (index: number, value: string) => {
    const cleanValue = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!cleanValue) return;

    const newCode = [...code];
    newCode[index] = cleanValue.substring(cleanValue.length - 1);
    setCode(newCode);

    // Auto-focus next input
    if (index < 5 && newCode[index]) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      const newCode = [...code];
      
      if (newCode[index]) {
        newCode[index] = '';
        setCode(newCode);
      } else if (index > 0) {
        newCode[index - 1] = '';
        setCode(newCode);
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (pasteData.length === 6) {
      const newCode = pasteData.split('');
      setCode(newCode);
      inputRefs.current[5]?.focus();
    }
  };

  const isComplete = code.every(char => char !== '');

  const handleVerify = async () => {
    const fullCode = code.join('');
    if (fullCode.length < 6) return;

    setPhase('verifying');
    try {
      const response = await fetch('/api/verify-reward', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: fullCode,
          staffId: staffId,
        }),
      });

      const result = await response.json();

      if (response.ok && result.valid) {
        setVerifiedDetails({
          customerName: result.customerName,
          rewardTitle: result.rewardTitle,
        });
        setPhase('success');
        toast({
          title: 'Ödül Doğrulandı',
          description: 'Ödül başarıyla kullandırıldı ve müşterinin damgaları sıfırlandı.',
          variant: 'success',
        });
      } else {
        setErrorMsg(result.error || 'Geçersiz ödül kodu.');
        setPhase('error');
        
        // Auto return to input after 2s
        setTimeout(() => {
          setCode(Array(6).fill(''));
          setPhase('input');
        }, 2500);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
      setPhase('error');
      setTimeout(() => {
        setCode(Array(6).fill(''));
        setPhase('input');
      }, 2500);
    }
  };

  // Trigger auto verify on entering 6th char
  useEffect(() => {
    if (isComplete && phase === 'input') {
      handleVerify();
    }
  }, [code, isComplete, phase]);

  return (
    <div className="w-full max-w-md mx-auto">
      {phase === 'input' && (
        <div className="glass-premium rounded-3xl p-6 border border-border-gold/30 space-y-6">
          <div className="text-center">
            <h3 className="text-base font-bold font-display text-coffee-950">Ödül Doğrulama</h3>
            <p className="text-[11px] text-coffee-500">Müşterinin 6 haneli ödül kodunu veya <b>kalıcı referans kodunu</b> girin.</p>
          </div>

          {/* Verification Code Box Row */}
          <div className="flex justify-between gap-2">
            {code.map((char, index) => (
              <input
                key={index}
                ref={el => { inputRefs.current[index] = el!; }}
                type="text"
                maxLength={1}
                value={char}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={index === 0 ? handlePaste : undefined}
                className="w-12 h-14 bg-white/50 border border-border-light rounded-xl text-center font-bold text-lg text-coffee-900 focus:bg-white focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold/30 transition-all uppercase"
              />
            ))}
          </div>

          <button
            onClick={handleVerify}
            disabled={!isComplete}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-6 rounded-xl shadow-lg hover:shadow-emerald-500/30 transition-all text-xs tracking-wider uppercase disabled:opacity-50 disabled:pointer-events-none"
          >
            Doğrula
          </button>
        </div>
      )}

      {phase === 'verifying' && (
        <div className="glass-premium rounded-3xl p-8 border border-border-gold/30 text-center py-12 space-y-4">
          <div className="w-12 h-12 border-4 border-gold border-t-transparent rounded-full animate-spin-slow mx-auto" />
          <p className="text-xs font-semibold text-coffee-700">Kod kontrol ediliyor, lütfen bekleyin...</p>
        </div>
      )}

      {phase === 'success' && verifiedDetails && (
        <div className="glass-premium rounded-3xl p-8 border border-emerald-500/30 text-center py-10 space-y-5 animate-scale-in">
          <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
            <CheckCircle className="w-8 h-8 text-emerald-500" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-coffee-950">İşlem Onaylandı!</h4>
            <p className="text-xs text-coffee-500 mt-1">Ödül başarıyla teslim edilmiştir.</p>
          </div>
          <div className="bg-coffee-50 border border-border-light rounded-xl p-4 text-left text-xs space-y-1">
            <div><span className="font-semibold text-coffee-500">Müşteri:</span> {verifiedDetails.customerName}</div>
            <div><span className="font-semibold text-coffee-500">Hediye:</span> {verifiedDetails.rewardTitle}</div>
          </div>
          <button
            onClick={() => {
              setCode(Array(6).fill(''));
              setPhase('input');
            }}
            className="w-full bg-gold-gradient text-white font-bold py-3 px-6 rounded-xl text-xs uppercase tracking-wider shadow"
          >
            Yeni Doğrulama Yap
          </button>
        </div>
      )}

      {phase === 'error' && (
        <div className="glass-premium rounded-3xl p-8 border border-red-500/30 text-center py-10 space-y-4 animate-shake">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500 rounded-full flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-coffee-950">Geçersiz Kod!</h4>
            <p className="text-xs text-red-500 font-semibold mt-1">{errorMsg}</p>
          </div>
        </div>
      )}
    </div>
  );
}
