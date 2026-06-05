'use client';

import React, { useEffect, useState } from 'react';
import { Search, Plus, Minus, RotateCcw, Trash2, ShieldAlert, Award } from 'lucide-react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { Customer } from '@/lib/types';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, updateDoc, increment, addDoc, Timestamp } from 'firebase/firestore';
import { formatPhone, formatRelativeTime, toDate } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';

export default function CustomersAdminPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<(Customer & { id: string })[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<(Customer & { id: string })[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({ count: 0, stamps: 0, visits: 0 });

  // Dialog states for manual operations
  const [selectedCustomer, setSelectedCustomer] = useState<(Customer & { id: string }) | null>(null);
  const [dialogAction, setDialogAction] = useState<'minus' | 'reset' | 'delete' | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [isDialogSubmitting, setIsDialogSubmitting] = useState(false);

  const fetchCustomers = async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, 'customers'), where('isDeleted', '==', false));
      const snap = await getDocs(q);
      
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      // Client-side sort by createdAt desc
      list.sort((a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime());
      
      setCustomers(list);
      setFilteredCustomers(list);

      // Calc stats
      const totalStamps = list.reduce((acc, c) => acc + (c.stamps || 0), 0);
      const totalVisits = list.reduce((acc, c) => acc + (c.totalVisits || 0), 0);
      setStats({ count: list.length, stamps: totalStamps, visits: totalVisits });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Müşteri verileri yüklenirken bir sorun oluştu.',
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Filter clients
  useEffect(() => {
    const term = search.toLowerCase();
    if (!term) {
      setFilteredCustomers(customers);
      return;
    }

    const filtered = customers.filter(c => 
      c.name.toLowerCase().includes(term) ||
      c.phone.includes(term) ||
      c.email.toLowerCase().includes(term)
    );
    setFilteredCustomers(filtered);
  }, [search, customers]);

  const handleQuickAddStamp = async (c: Customer & { id: string }) => {
    try {
      const docRef = doc(db, 'customers', c.id);
      await updateDoc(docRef, {
        stamps: increment(1),
        totalVisits: increment(1),
        lastVisit: Timestamp.now(),
      });

      // 1b. Check if referral bonus should be awarded to the referrer (only on first stamp/visit)
      if (c.referredBy && !c.referredBonusPaid && (c.totalVisits || 0) === 0) {
        try {
          const referralQuery = query(
            collection(db, 'customers'),
            where('referralCode', '==', c.referredBy),
            where('isDeleted', '==', false)
          );
          const referralDocs = await getDocs(referralQuery);
          if (!referralDocs.empty) {
            const referrerDoc = referralDocs.docs[0];
            const referrerData = referrerDoc.data();
            
            // Increment referrer's stamps by 1
            await updateDoc(doc(db, 'customers', referrerDoc.id), {
              stamps: increment(1),
              referralCount: increment(1),
            });

            // Log stamp log for the referrer
            await addDoc(collection(db, 'stampLogs'), {
              customerId: referrerDoc.id,
              customerName: referrerData.name,
              staffId: 'admin_dashboard',
              staffName: 'Yönetici',
              timestamp: Timestamp.now(),
              type: 'stamp',
              adminNote: `Davet ettiği arkadaşı ${c.name} ilk siparişini verdiği için +1 referans damgası eklendi.`
            });

            // Mark bonus as paid on current customer
            await updateDoc(docRef, {
              referredBonusPaid: true
            });

            // Send Twilio notification to referrer that they got a bonus stamp
            try {
              const settingsSnap = await getDocs(collection(db, 'settings'));
              const stampsRequiredSetting = settingsSnap.empty ? 10 : (settingsSnap.docs[0].data().stampsRequired || 10);
              const referrerStamps = (referrerData.stamps || 0) + 1;

              await fetch('/api/notifications/send', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  phone: referrerData.phone,
                  name: referrerData.name,
                  type: 'stamp',
                  stampsCount: referrerStamps,
                  stampsRequired: stampsRequiredSetting
                })
              });
            } catch (notifyErr) {
              console.error('Failed to notify referrer:', notifyErr);
            }
          }
        } catch (referralErr) {
          console.error('Error applying referral bonus:', referralErr);
        }
      }

      await addDoc(collection(db, 'stampLogs'), {
        customerId: c.id,
        customerName: c.name,
        staffId: 'admin_dashboard',
        staffName: 'Yönetici',
        timestamp: Timestamp.now(),
        type: 'stamp',
        adminNote: 'Yönetici tarafından hızlı damga ekleme',
      });

      toast({
        title: 'Damga Eklendi',
        description: `${c.name} isimli müşteriye +1 damga yüklendi.`,
        variant: 'success',
      });

      fetchCustomers();
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'İşlem tamamlanamadı.',
        variant: 'error',
      });
    }
  };

  const handleDialogSubmit = async () => {
    if (!selectedCustomer || !dialogAction || !adminNote.trim()) {
      toast({
        title: 'Hata',
        description: 'Lütfen işlem gerekçesini (yönetici notu) doldurunuz.',
        variant: 'error',
      });
      return;
    }

    setIsDialogSubmitting(true);
    try {
      const docRef = doc(db, 'customers', selectedCustomer.id);
      const now = Timestamp.now();

      if (dialogAction === 'minus') {
        const newStamps = Math.max(0, selectedCustomer.stamps - 1);
        await updateDoc(docRef, { stamps: newStamps });
        
        await addDoc(collection(db, 'stampLogs'), {
          customerId: selectedCustomer.id,
          customerName: selectedCustomer.name,
          staffId: 'admin_dashboard',
          staffName: 'Yönetici',
          timestamp: now,
          type: 'manual_adjustment',
          adminNote: `Hızlı damga çıkarma (-1). Not: ${adminNote}`,
        });

        toast({
          title: 'Damga Çıkarıldı',
          description: `${selectedCustomer.name} isimli müşteriden -1 damga düşüldü.`,
          variant: 'success',
        });
      } else if (dialogAction === 'reset') {
        await updateDoc(docRef, { stamps: 0 });
        
        await addDoc(collection(db, 'stampLogs'), {
          customerId: selectedCustomer.id,
          customerName: selectedCustomer.name,
          staffId: 'admin_dashboard',
          staffName: 'Yönetici',
          timestamp: now,
          type: 'manual_adjustment',
          adminNote: `Damga sıfırlama (0). Not: ${adminNote}`,
        });

        toast({
          title: 'Kart Sıfırlandı',
          description: `${selectedCustomer.name} isimli müşterinin tüm pulları temizlendi.`,
          variant: 'success',
        });
      } else if (dialogAction === 'delete') {
        await updateDoc(docRef, { isDeleted: true });
        
        await addDoc(collection(db, 'stampLogs'), {
          customerId: selectedCustomer.id,
          customerName: selectedCustomer.name,
          staffId: 'admin_dashboard',
          staffName: 'Yönetici',
          timestamp: now,
          type: 'manual_adjustment',
          adminNote: `Kullanıcı yumuşak silme (Soft delete). Not: ${adminNote}`,
        });

        toast({
          title: 'Müşteri Silindi',
          description: `${selectedCustomer.name} verileri sistemden silindi.`,
          variant: 'success',
        });
      }

      setDialogAction(null);
      setSelectedCustomer(null);
      setAdminNote('');
      fetchCustomers();
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'İşlem tamamlanırken bir hata oluştu.',
        variant: 'error',
      });
    } finally {
      setIsDialogSubmitting(false);
    }
  };

  const getDialogConfig = () => {
    switch (dialogAction) {
      case 'minus':
        return { title: 'Damga Çıkar (-1)', desc: 'Müşterinin kartından 1 damga düşmek üzeresiniz. Bu işlem loglanacaktır.', btnLabel: 'Damga Düş', color: 'bg-zinc-600 hover:bg-zinc-700' };
      case 'reset':
        return { title: 'Kartı Sıfırla', desc: 'Müşterinin tüm birikmiş damgalarını sıfırlamak üzeresiniz. Bu işlem geri alınamaz!', btnLabel: 'Sıfırla', color: 'bg-red-600 hover:bg-red-700' };
      case 'delete':
        return { title: 'Müşteriyi Sil', desc: 'Müşteri hesabını silmek (arşivlemek) üzeresiniz. Müşteri arayüze giriş yapamayacaktır.', btnLabel: 'Müşteriyi Sil', color: 'bg-red-600 hover:bg-red-700' };
      default:
        return { title: '', desc: '', btnLabel: '', color: '' };
    }
  };

  const config = getDialogConfig();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 skeleton w-full max-w-sm" />
        <div className="h-64 skeleton w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top statistics summary row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="stat-card">
          <p className="text-[10px] font-bold text-coffee-500 uppercase tracking-wider">Müşteri Sayısı</p>
          <p className="text-xl font-bold text-coffee-950 mt-1">{stats.count}</p>
        </div>
        <div className="stat-card">
          <p className="text-[10px] font-bold text-coffee-500 uppercase tracking-wider">Aktif Damgalar</p>
          <p className="text-xl font-bold text-coffee-950 mt-1">{stats.stamps}</p>
        </div>
        <div className="stat-card">
          <p className="text-[10px] font-bold text-coffee-500 uppercase tracking-wider">Toplam Ziyaret</p>
          <p className="text-xl font-bold text-coffee-950 mt-1">{stats.visits}</p>
        </div>
      </div>

      {/* Search Filter Toolbar */}
      <div className="flex items-center gap-3 w-full max-w-md bg-white border border-border-light rounded-xl px-3 py-2">
        <Search className="w-4 h-4 text-coffee-400 flex-shrink-0" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="İsim, telefon veya e-posta ile ara..."
          className="w-full text-xs text-coffee-900 placeholder-coffee-400 font-medium focus:outline-none"
        />
      </div>

      {/* Main Customers Table */}
      <div className="w-full bg-white rounded-2xl border border-border-light overflow-x-auto scrollbar-thin shadow-sm">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Müşteri Adı</th>
              <th>E-posta</th>
              <th>Telefon</th>
              <th>Damgalar</th>
              <th>Ziyaret</th>
              <th>Son Ziyaret</th>
              <th className="text-right">İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustomers.length > 0 ? (
              filteredCustomers.map((c) => (
                <tr key={c.id}>
                  <td className="font-semibold">{c.name}</td>
                  <td className="text-coffee-600 font-medium">{c.email}</td>
                  <td className="font-mono text-xs">{formatPhone(c.phone)}</td>
                  <td>
                    <span className="inline-flex items-center gap-1 bg-gold/10 text-gold-dark font-bold text-xs px-2.5 py-0.5 rounded-full border border-gold/20">
                      <Award className="w-3.5 h-3.5" />
                      {c.stamps}
                    </span>
                  </td>
                  <td className="font-semibold">{c.totalVisits || 0}</td>
                  <td className="text-xs text-coffee-500 font-medium">
                    {c.lastVisit ? formatRelativeTime(toDate(c.lastVisit)) : 'Hiç yok'}
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => handleQuickAddStamp(c)}
                        className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 transition-all border border-emerald-500/10"
                        title="Damga Ekle (+1)"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedCustomer(c);
                          setDialogAction('minus');
                        }}
                        className="p-1.5 rounded-lg bg-zinc-500/10 text-zinc-600 hover:bg-zinc-500/20 transition-all border border-zinc-500/10"
                        title="Damga Çıkar (-1)"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedCustomer(c);
                          setDialogAction('reset');
                        }}
                        className="p-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-all border border-red-500/10"
                        title="Kartı Sıfırla"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedCustomer(c);
                          setDialogAction('delete');
                        }}
                        className="p-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-all border border-red-500/10"
                        title="Müşteriyi Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="text-center py-12 text-coffee-400 font-medium">
                  Müşteri bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Dialog for minus, reset, delete confirmations */}
      {dialogAction && selectedCustomer && (
        <AlertDialog.Root open={true} onOpenChange={(open) => !open && setDialogAction(null)}>
          <AlertDialog.Portal>
            <AlertDialog.Overlay className="fixed inset-0 bg-coffee-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <AlertDialog.Content className="w-full max-w-md bg-coffee-50 rounded-2xl p-6 border border-border-gold/30 shadow-2xl relative focus:outline-none">
                <div className="flex gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 flex-shrink-0">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <AlertDialog.Title className="text-sm font-bold text-coffee-950">
                      {config.title}
                    </AlertDialog.Title>
                    <AlertDialog.Description className="text-xs text-coffee-500 mt-1">
                      {config.desc}
                    </AlertDialog.Description>
                  </div>
                </div>

                <div className="space-y-3 mb-6">
                  <div className="bg-coffee-100/50 p-2.5 rounded-lg text-xs font-semibold text-coffee-800">
                    Müşteri: {selectedCustomer.name} ({formatPhone(selectedCustomer.phone)})
                  </div>
                  
                  <div className="space-y-1">
                    <label htmlFor="admin-note-input" className="block text-[10px] font-bold text-coffee-700 uppercase tracking-wider">
                      İşlem Gerekçesi (Zorunlu Not)
                    </label>
                    <textarea
                      id="admin-note-input"
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Bu düzeltmeyi neden yapıyorsunuz? (örn: Müşteri iadesi, barista hatası)"
                      rows={3}
                      className="w-full bg-white border border-border-light rounded-xl p-2.5 text-xs text-coffee-900 focus:border-gold focus:outline-none transition-all"
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <AlertDialog.Cancel
                    onClick={() => {
                      setDialogAction(null);
                      setSelectedCustomer(null);
                      setAdminNote('');
                    }}
                    className="px-4 py-2 bg-white border border-border-light rounded-xl text-xs font-bold text-coffee-600 hover:bg-coffee-100 transition-all focus:outline-none"
                    disabled={isDialogSubmitting}
                  >
                    Vazgeç
                  </AlertDialog.Cancel>
                  
                  <AlertDialog.Action
                    onClick={(e) => {
                      e.preventDefault();
                      handleDialogSubmit();
                    }}
                    className={`px-4 py-2 text-white rounded-xl text-xs font-bold transition-all focus:outline-none ${config.color}`}
                    disabled={isDialogSubmitting || !adminNote.trim()}
                  >
                    {isDialogSubmitting ? 'İşleniyor...' : config.btnLabel}
                  </AlertDialog.Action>
                </div>
              </AlertDialog.Content>
            </AlertDialog.Overlay>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      )}
    </div>
  );
}
