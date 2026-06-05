'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { Landmark, Lock, User } from 'lucide-react';
import { adminLoginSchema } from '@/lib/types';
import { auth } from '@/lib/firebase';
import { signInWithEmailAndPassword, onAuthStateChanged } from 'firebase/auth';
import { useToast } from '@/components/ui/Toast';

export default function AdminLoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  // Redirect if already authenticated
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        router.push('/admin/dashboard');
      }
    });
    return () => unsub();
  }, [router]);

  const onSubmit = async (data: any) => {
    setIsSubmitting(true);
    setIsError(false);
    
    // Automatically append domain
    const email = `${data.username}@rexxcoffee.com`;

    try {
      await signInWithEmailAndPassword(auth, email, data.password);
      toast({
        title: 'Giriş Başarılı',
        description: 'Yönetim paneline yönlendiriliyorsunuz.',
        variant: 'success',
      });
      router.push('/admin/dashboard');
    } catch (err: any) {
      console.error(err);
      setIsError(true);
      toast({
        title: 'Hata',
        description: `Giriş başarısız: ${err.code || err.message || 'Kullanıcı adı veya şifre yanlış.'}`,
        variant: 'error',
      });
      setTimeout(() => setIsError(false), 500);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 z-10 bg-coffee-gradient">
      <div className="bokeh-bg">
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
      </div>

      <div className={`w-full max-w-md glass-premium-gold rounded-3xl p-8 flex flex-col shadow-2xl border border-border-gold/30 ${isError ? 'animate-shake' : ''}`}>
        <div className="w-16 h-16 bg-gold/10 rounded-full flex items-center justify-center border border-gold/30 animate-float mb-4 mx-auto">
          <Landmark className="w-8 h-8 text-gold" />
        </div>

        <h1 className="text-2xl font-bold font-display text-coffee-950 text-center tracking-wide mb-1">
          Rexx Coffee
        </h1>
        <p className="text-coffee-600 text-xs text-center mb-8 tracking-wider font-semibold">
          YÖNETİM PANELİ GİRİŞİ
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
              Kullanıcı Adı
            </label>
            <div className="relative flex items-center">
              <User className="absolute left-3 w-4 h-4 text-coffee-400" />
              <input
                type="text"
                {...register('username')}
                placeholder="admin / patron / mudur"
                className="w-full bg-white/50 border border-border-light rounded-xl py-2.5 pl-10 pr-4 text-coffee-900 placeholder-coffee-400 font-medium text-xs focus:bg-white focus:border-gold focus:outline-none transition-all"
                disabled={isSubmitting}
              />
            </div>
            {errors.username && (
              <span className="text-[10px] text-red-500 font-semibold">{errors.username.message as string}</span>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
              Şifre
            </label>
            <div className="relative flex items-center">
              <Lock className="absolute left-3 w-4 h-4 text-coffee-400" />
              <input
                type="password"
                {...register('password')}
                placeholder="••••••••"
                className="w-full bg-white/50 border border-border-light rounded-xl py-2.5 pl-10 pr-4 text-coffee-900 placeholder-coffee-400 font-medium text-xs focus:bg-white focus:border-gold focus:outline-none transition-all"
                disabled={isSubmitting}
              />
            </div>
            {errors.password && (
              <span className="text-[10px] text-red-500 font-semibold">{errors.password.message as string}</span>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gold-gradient text-white font-bold py-3.5 px-6 rounded-xl shadow-lg hover:shadow-gold/35 active:scale-[0.98] transition-all text-xs tracking-wider uppercase flex items-center justify-center gap-2 btn-shimmer"
          >
            {isSubmitting ? 'Giriş Yapılıyor...' : 'Yönetime Giriş Yap'}
          </button>
        </form>
      </div>
    </div>
  );
}
