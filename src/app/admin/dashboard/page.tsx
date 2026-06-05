'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Landmark, Users, Gift, TrendingUp, Activity } from 'lucide-react';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where, Timestamp } from 'firebase/firestore';
import { toDate } from '@/lib/utils';

// Dynamically import Recharts to avoid SSR errors
const ResponsiveContainer = dynamic(() => import('recharts').then(mod => mod.ResponsiveContainer), { ssr: false });
const AreaChart = dynamic(() => import('recharts').then(mod => mod.AreaChart), { ssr: false });
const Area = dynamic(() => import('recharts').then(mod => mod.Area), { ssr: false });
const BarChart = dynamic(() => import('recharts').then(mod => mod.BarChart), { ssr: false });
const Bar = dynamic(() => import('recharts').then(mod => mod.Bar), { ssr: false });
const XAxis = dynamic(() => import('recharts').then(mod => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import('recharts').then(mod => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import('recharts').then(mod => mod.CartesianGrid), { ssr: false });
const Tooltip = dynamic(() => import('recharts').then(mod => mod.Tooltip), { ssr: false });

export default function DashboardPage() {
  const [stats, setStats] = useState({
    todayVisits: 0,
    totalCustomers: 0,
    rewardsClaimed: 0,
    activeCustomers: 0,
  });
  const [weeklyVisitsData, setWeeklyVisitsData] = useState<any[]>([]);
  const [newRegistrationsData, setNewRegistrationsData] = useState<any[]>([]);
  const [topCustomersData, setTopCustomersData] = useState<any[]>([]);
  const [staffPerformanceData, setStaffPerformanceData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOf14DaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
        const startOf7DaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        // Parallel Fetching
        const [customersSnap, staffSnap, stampLogsSnap] = await Promise.all([
          getDocs(collection(db, 'customers')),
          getDocs(collection(db, 'staff')),
          getDocs(collection(db, 'stampLogs')),
        ]);

        const customers = customersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
        const nonDeletedCustomers = customers.filter(c => !c.isDeleted);
        const staff = staffSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
        const logs = stampLogsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));

        // 1. STATS CALCULATIONS
        // Today's stamp visits
        const todayStampLogs = logs.filter(log => {
          const logDate = toDate(log.timestamp);
          return logDate >= startOfDay && log.type === 'stamp';
        });

        // Sum claimed rewards
        const totalRewardsClaimed = nonDeletedCustomers.reduce((acc, c) => acc + (c.rewardsClaimed || 0), 0);

        // Active customers (visits in last 14 days)
        const activeCustomersCount = nonDeletedCustomers.filter(c => {
          if (!c.lastVisit) return false;
          return toDate(c.lastVisit) >= startOf14DaysAgo;
        }).length;

        setStats({
          todayVisits: todayStampLogs.length,
          totalCustomers: nonDeletedCustomers.length,
          rewardsClaimed: totalRewardsClaimed,
          activeCustomers: activeCustomersCount,
        });

        // 2. CHART 1: WEEKLY VISITS (Last 7 Days AreaChart)
        const weekdayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
        const weeklyVisitsMap = new Map();
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
          const dateStr = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
          weeklyVisitsMap.set(dateStr, 0);
        }

        logs.forEach(log => {
          if (log.type !== 'stamp') return;
          const logDate = toDate(log.timestamp);
          if (logDate >= startOf7DaysAgo) {
            const dateStr = logDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
            if (weeklyVisitsMap.has(dateStr)) {
              weeklyVisitsMap.set(dateStr, weeklyVisitsMap.get(dateStr) + 1);
            }
          }
        });

        const weeklyVisitsList = Array.from(weeklyVisitsMap.entries()).map(([day, count]) => ({
          gun: day,
          ziyaret: count,
        }));
        setWeeklyVisitsData(weeklyVisitsList);

        // 3. CHART 2: DAILY REGISTRATIONS (Last 7 Days BarChart)
        const weeklyRegMap = new Map();
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
          const dateStr = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
          weeklyRegMap.set(dateStr, 0);
        }

        nonDeletedCustomers.forEach(c => {
          if (!c.createdAt) return;
          const regDate = toDate(c.createdAt);
          if (regDate >= startOf7DaysAgo) {
            const dateStr = regDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
            if (weeklyRegMap.has(dateStr)) {
              weeklyRegMap.set(dateStr, weeklyRegMap.get(dateStr) + 1);
            }
          }
        });

        const weeklyRegList = Array.from(weeklyRegMap.entries()).map(([day, count]) => ({
          gun: day,
          kayit: count,
        }));
        setNewRegistrationsData(weeklyRegList);

        // 4. CHART 3: TOP 10 CUSTOMERS (Horizontal BarChart)
        const sortedCustomers = [...nonDeletedCustomers]
          .sort((a, b) => (b.totalVisits || 0) - (a.totalVisits || 0))
          .slice(0, 10)
          .map(c => ({
            name: c.name.split(' ')[0], // only show first name
            ziyaret: c.totalVisits || 0,
          }));
        setTopCustomersData(sortedCustomers);

        // 5. CHART 4: STAFF PERFORMANCE
        const staffPerformances = staff.map(s => ({
          name: s.name,
          damga: s.totalStampsGiven || 0,
        }));
        setStaffPerformanceData(staffPerformances);

      } catch (err) {
        console.error('Error fetching dashboard analytics:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-28 skeleton" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-80 skeleton" />
          <div className="h-80 skeleton" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center text-gold">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-coffee-500 uppercase tracking-wider">Bugünkü Ziyaret</p>
            <p className="text-2xl font-extrabold text-coffee-950 mt-1">{stats.todayVisits}</p>
          </div>
        </div>

        <div className="stat-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center text-gold">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-coffee-500 uppercase tracking-wider">Toplam Müşteri</p>
            <p className="text-2xl font-extrabold text-coffee-950 mt-1">{stats.totalCustomers}</p>
          </div>
        </div>

        <div className="stat-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center text-gold">
            <Gift className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-coffee-500 uppercase tracking-wider">Kazanılan Ödüller</p>
            <p className="text-2xl font-extrabold text-coffee-950 mt-1">{stats.rewardsClaimed}</p>
          </div>
        </div>

        <div className="stat-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center text-gold">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-coffee-500 uppercase tracking-wider">Aktif (14 Gün)</p>
            <p className="text-2xl font-extrabold text-coffee-950 mt-1">{stats.activeCustomers}</p>
          </div>
        </div>
      </div>

      {/* Grid containing charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Visits AreaChart */}
        <div className="stat-card flex flex-col h-80">
          <h3 className="text-xs font-bold text-coffee-950 uppercase tracking-wider mb-4">Haftalık Ziyaretler</h3>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyVisitsData}>
                <defs>
                  <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis dataKey="gun" tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <YAxis tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: '#ffffff', borderColor: '#e4e4e7' }} />
                <Area type="monotone" dataKey="ziyaret" stroke="#06b6d4" fillOpacity={1} fill="url(#colorVisits)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Registrations BarChart */}
        <div className="stat-card flex flex-col h-80">
          <h3 className="text-xs font-bold text-coffee-950 uppercase tracking-wider mb-4">Yeni Müşteri Kayıtları</h3>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={newRegistrationsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis dataKey="gun" tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <YAxis tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: '#ffffff', borderColor: '#e4e4e7' }} />
                <Bar dataKey="kayit" fill="#09090b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 10 Customers BarChart */}
        <div className="stat-card flex flex-col h-80">
          <h3 className="text-xs font-bold text-coffee-950 uppercase tracking-wider mb-4">En Çok Ziyaret Eden Müşteriler (Top 10)</h3>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCustomersData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: '#ffffff', borderColor: '#e4e4e7' }} />
                <Bar dataKey="ziyaret" fill="#06b6d4" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Staff Performance BarChart */}
        <div className="stat-card flex flex-col h-80">
          <h3 className="text-xs font-bold text-coffee-950 uppercase tracking-wider mb-4">Personel Performansı (Verilen Damga)</h3>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={staffPerformanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <YAxis tick={{ fontSize: 10, fill: '#71717a' }} stroke="#d4d4d8" />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: '#ffffff', borderColor: '#e4e4e7' }} />
                <Bar dataKey="damga" fill="#22d3ee" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
