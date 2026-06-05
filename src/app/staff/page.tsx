'use client';

import React, { useState, useEffect } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { Landmark, Award, CheckCircle, LogOut } from 'lucide-react';
import PinLogin from '@/components/staff/PinLogin';
import StampAction from '@/components/staff/StampAction';
import RewardVerify from '@/components/staff/RewardVerify';

export default function StaffPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [staffId, setStaffId] = useState('');
  const [staffName, setStaffName] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check sessionStorage on mount
    const savedId = sessionStorage.getItem('rexx_staff_id');
    const savedName = sessionStorage.getItem('rexx_staff_name');
    if (savedId && savedName) {
      setStaffId(savedId);
      setStaffName(savedName);
      setIsLoggedIn(true);
    }
    setIsLoading(false);
  }, []);

  const handleLogin = (id: string, name: string) => {
    setStaffId(id);
    setStaffName(name);
    setIsLoggedIn(true);
    sessionStorage.setItem('rexx_staff_id', id);
    sessionStorage.setItem('rexx_staff_name', name);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('rexx_staff_id');
    sessionStorage.removeItem('rexx_staff_name');
    setStaffId('');
    setStaffName('');
    setIsLoggedIn(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-coffee-gradient flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 bg-gold/10 rounded-full flex items-center justify-center border border-gold/30 animate-pulse mb-4">
          <Landmark className="w-8 h-8 text-gold" />
        </div>
        <div className="w-12 h-12 border-4 border-gold border-t-transparent rounded-full animate-spin-slow" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <PinLogin onLogin={handleLogin} />;
  }

  return (
    <div className="relative min-h-screen bg-coffee-gradient pb-16 px-4 pt-6 z-10 max-w-md mx-auto flex flex-col">
      <div className="bokeh-bg">
        <div className="bokeh-circle" />
        <div className="bokeh-circle" />
      </div>

      {/* Header toolbar */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-2">
          <Landmark className="w-6 h-6 text-gold" />
          <span className="font-bold font-display text-coffee-950 text-sm tracking-wide">
            Rexx Coffee
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-coffee-800 bg-white/60 border border-border-light px-2.5 py-1 rounded-full">
            👤 {staffName}
          </span>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg bg-white/60 border border-border-light text-coffee-500 hover:text-red-500 transition-colors"
            title="Çıkış Yap"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Radix Tabs container */}
      <Tabs.Root defaultValue="stamp" className="flex-1 flex flex-col space-y-6">
        <Tabs.List className="flex bg-white/50 border border-border-light p-1 rounded-xl shadow-sm">
          <Tabs.Trigger
            value="stamp"
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold text-coffee-500 data-[state=active]:bg-gold-gradient data-[state=active]:text-white transition-all outline-none"
          >
            <Award className="w-4 h-4" />
            Damga Ver
          </Tabs.Trigger>
          <Tabs.Trigger
            value="verify"
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold text-coffee-500 data-[state=active]:bg-gold-gradient data-[state=active]:text-white transition-all outline-none"
          >
            <CheckCircle className="w-4 h-4" />
            Ödül Doğrula
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="stamp" className="flex-1 focus:outline-none outline-none">
          <StampAction staffId={staffId} staffName={staffName} />
        </Tabs.Content>
        <Tabs.Content value="verify" className="flex-1 focus:outline-none outline-none">
          <RewardVerify staffId={staffId} staffName={staffName} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
