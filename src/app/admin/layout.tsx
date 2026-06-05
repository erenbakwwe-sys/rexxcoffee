'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Landmark, LayoutDashboard, Users, UserCog, Megaphone, Settings, LogOut, Menu, X } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsAuthenticated(true);
        setUserEmail(user.email || '');
      } else {
        setIsAuthenticated(false);
        // If we're on /admin/login, don't redirect to login to avoid loop
        if (pathname !== '/admin/login') {
          router.push('/admin/login');
        }
      }
      setIsLoading(false);
    });

    return () => unsub();
  }, [router, pathname]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push('/admin/login');
    } catch (err) {
      console.error(err);
    }
  };

  const navLinks = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'Müşteriler', path: '/admin/customers', icon: <Users className="w-4 h-4" /> },
    { label: 'Personel', path: '/admin/staff', icon: <UserCog className="w-4 h-4" /> },
    { label: 'Kampanyalar', path: '/admin/campaigns', icon: <Megaphone className="w-4 h-4" /> },
    { label: 'Ayarlar', path: '/admin/settings', icon: <Settings className="w-4 h-4" /> },
  ];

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

  // If we are on login page, just render children directly (no sidebar/header)
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (!isAuthenticated) {
    return null;
  }

  const userInitial = userEmail ? userEmail.charAt(0).toUpperCase() : 'A';
  const getPageTitle = () => {
    const currentLink = navLinks.find(link => pathname === link.path);
    return currentLink ? currentLink.label : 'Yönetim Paneli';
  };

  return (
    <div className="min-h-screen bg-coffee-gradient flex relative">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex md:flex-col fixed top-0 bottom-0 left-0 w-60 bg-coffee-950 border-r border-border-gold/25 text-coffee-100 z-30">
        <div className="p-6 border-b border-border-gold/15 flex items-center gap-3">
          <Landmark className="w-6 h-6 text-gold" />
          <span className="font-bold font-display text-white tracking-wide">
            Rexx Coffee
          </span>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              href={link.path}
              className={`sidebar-link ${pathname === link.path ? 'active' : ''}`}
            >
              {link.icon}
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-border-gold/15 flex flex-col gap-3">
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 bg-gold-gradient text-white rounded-full flex items-center justify-center font-bold text-xs">
              {userInitial}
            </div>
            <span className="text-xs font-semibold truncate text-coffee-300">
              {userEmail}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2 text-xs font-bold text-red-400 hover:text-red-300 hover:bg-red-950/20 rounded-lg transition-all"
          >
            <LogOut className="w-4 h-4" />
            Çıkış Yap
          </button>
        </div>
      </aside>

      {/* MOBILE DRAWER SIDEBAR */}
      {isMobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-coffee-950/60 backdrop-blur-sm z-40 md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <aside className="fixed top-0 bottom-0 left-0 w-60 bg-coffee-950 text-coffee-100 z-50 flex flex-col animate-slide-right md:hidden">
            <div className="p-6 border-b border-border-gold/15 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Landmark className="w-6 h-6 text-gold" />
                <span className="font-bold font-display text-white tracking-wide">
                  Rexx Coffee
                </span>
              </div>
              <button onClick={() => setIsMobileMenuOpen(false)} className="text-coffee-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-4 py-6 space-y-2">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  href={link.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`sidebar-link ${pathname === link.path ? 'active' : ''}`}
                >
                  {link.icon}
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className="p-4 border-t border-border-gold/15 flex flex-col gap-3">
              <div className="flex items-center gap-3 px-2">
                <div className="w-8 h-8 bg-gold-gradient text-white rounded-full flex items-center justify-center font-bold text-xs">
                  {userInitial}
                </div>
                <span className="text-xs font-semibold truncate text-coffee-300">
                  {userEmail}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-3 py-2 text-xs font-bold text-red-400 hover:text-red-300 hover:bg-red-950/20 rounded-lg transition-all"
              >
                <LogOut className="w-4 h-4" />
                Çıkış Yap
              </button>
            </div>
          </aside>
        </>
      )}

      {/* MAIN WRAPPER CONTAINER */}
      <div className="flex-1 flex flex-col md:ml-60 min-w-0">
        {/* TOP TOOLBAR */}
        <header className="h-16 border-b border-border-light bg-white/70 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-1 rounded-lg text-coffee-800 hover:bg-coffee-100 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-sm font-bold font-display text-coffee-950 uppercase tracking-wider">
              {getPageTitle()}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-coffee-600 hidden md:block">
              Yönetici Modu
            </span>
            <div className="w-8 h-8 bg-gold/15 text-gold border border-gold/30 rounded-full flex items-center justify-center font-bold text-xs">
              {userInitial}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT CONTAINER */}
        <main className="p-6 flex-1 max-w-7xl w-full mx-auto relative z-10">
          <div className="bokeh-bg">
            <div className="bokeh-circle opacity-5" />
            <div className="bokeh-circle opacity-5" />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
