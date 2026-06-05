'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2, Search, Lock, User, UserCheck } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { Staff, staffSchema } from '@/lib/types';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, addDoc, updateDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import { hashPin, formatDate, toDate } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';

export default function StaffAdminPage() {
  const { toast } = useToast();
  const [staff, setStaff] = useState<(Staff & { id: string })[]>([]);
  const [filteredStaff, setFilteredStaff] = useState<(Staff & { id: string })[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  // Delete dialog states
  const [selectedStaff, setSelectedStaff] = useState<(Staff & { id: string }) | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: '',
      pin: '',
    },
  });

  const fetchStaff = async () => {
    setIsLoading(true);
    try {
      const snap = await getDocs(collection(db, 'staff'));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      // Sort client-side by name
      list.sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));
      setStaff(list);
      setFilteredStaff(list);
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Personel verileri yüklenirken bir sorun oluştu.',
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  // Filter staff by name
  useEffect(() => {
    const term = search.toLowerCase();
    if (!term) {
      setFilteredStaff(staff);
      return;
    }
    const filtered = staff.filter(s => s.name.toLowerCase().includes(term));
    setFilteredStaff(filtered);
  }, [search, staff]);

  const onAddSubmit = async (data: any) => {
    setIsAdding(true);
    try {
      const hashedPin = await hashPin(data.pin);
      
      const newStaff: Omit<Staff, 'id'> = {
        name: data.name,
        pin: hashedPin,
        totalStampsGiven: 0,
        isActive: true,
        createdAt: Timestamp.now(),
      };

      await addDoc(collection(db, 'staff'), newStaff);
      
      toast({
        title: 'Personel Eklendi',
        description: `${data.name} isimli personel başarıyla oluşturuldu.`,
        variant: 'success',
      });

      setIsAddOpen(false);
      reset();
      fetchStaff();
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Personel eklenirken bir hata oluştu.',
        variant: 'error',
      });
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'staff', id), {
        isActive: !currentStatus,
      });

      toast({
        title: 'Durum Güncellendi',
        description: 'Personel aktiflik durumu güncellendi.',
        variant: 'success',
      });

      // Update local state
      setStaff(prev => prev.map(s => s.id === id ? { ...s, isActive: !currentStatus } : s));
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Durum güncellenemedi.',
        variant: 'error',
      });
    }
  };

  const handleDeleteStaff = async () => {
    if (!selectedStaff) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'staff', selectedStaff.id));
      toast({
        title: 'Personel Silindi',
        description: `${selectedStaff.name} veritabanından başarıyla kaldırıldı.`,
        variant: 'success',
      });
      setSelectedStaff(null);
      fetchStaff();
    } catch (err) {
      console.error(err);
      toast({
        title: 'Hata',
        description: 'Personel silinirken bir hata oluştu.',
        variant: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div className="h-10 skeleton w-64" />
          <div className="h-10 skeleton w-32" />
        </div>
        <div className="h-64 skeleton w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search and Add Toolbar */}
      <div className="flex justify-between items-center gap-4">
        <div className="flex items-center gap-3 w-full max-w-sm bg-white border border-border-light rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-coffee-400 flex-shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Personel ismine göre ara..."
            className="w-full text-xs text-coffee-900 placeholder-coffee-400 font-medium focus:outline-none"
          />
        </div>

        <Dialog.Root open={isAddOpen} onOpenChange={setIsAddOpen}>
          <Dialog.Trigger className="bg-gold-gradient text-white font-bold py-2.5 px-4 rounded-xl shadow hover:shadow-gold/35 transition-all text-xs tracking-wider uppercase flex items-center gap-1.5 flex-shrink-0">
            <Plus className="w-4 h-4" />
            Personel Ekle
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-coffee-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <Dialog.Content className="w-full max-w-sm bg-coffee-50 rounded-2xl p-6 border border-border-gold/30 shadow-2xl relative focus:outline-none">
                
                <Dialog.Title className="text-sm font-bold text-coffee-950 mb-1">
                  Yeni Personel Ekle
                </Dialog.Title>
                <Dialog.Description className="text-xs text-coffee-500 mb-4">
                  Personel için isim ve 4 haneli sayısal bir giriş PIN'i ayarlayın.
                </Dialog.Description>

                <form onSubmit={handleSubmit(onAddSubmit)} className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
                      Ad Soyad
                    </label>
                    <div className="relative flex items-center">
                      <User className="absolute left-3 w-4 h-4 text-coffee-400" />
                      <input
                        type="text"
                        {...register('name')}
                        placeholder="Personel Adı"
                        className="w-full bg-white border border-border-light rounded-xl py-2 px-9 text-xs text-coffee-900 placeholder-coffee-400 font-medium focus:border-gold focus:outline-none transition-all"
                      />
                    </div>
                    {errors.name && (
                      <span className="text-[10px] text-red-500 font-semibold">{errors.name.message as string}</span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-coffee-700">
                      4 Haneli Giriş PIN
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="absolute left-3 w-4 h-4 text-coffee-400" />
                      <input
                        type="password"
                        maxLength={4}
                        {...register('pin')}
                        placeholder="1234"
                        className="w-full bg-white border border-border-light rounded-xl py-2 px-9 text-xs text-coffee-900 placeholder-coffee-400 font-medium focus:border-gold focus:outline-none transition-all"
                      />
                    </div>
                    {errors.pin && (
                      <span className="text-[10px] text-red-500 font-semibold">{errors.pin.message as string}</span>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-border-light">
                    <Dialog.Close className="px-4 py-2 bg-white border border-border-light rounded-xl text-xs font-bold text-coffee-600 hover:bg-coffee-100 transition-all focus:outline-none">
                      İptal
                    </Dialog.Close>
                    <button
                      type="submit"
                      disabled={isAdding}
                      className="px-4 py-2 bg-gold-gradient text-white rounded-xl text-xs font-bold shadow hover:shadow-gold/25 transition-all focus:outline-none"
                    >
                      {isAdding ? 'Ekleniyor...' : 'Ekle'}
                    </button>
                  </div>
                </form>
              </Dialog.Content>
            </Dialog.Overlay>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {/* Staff List Table */}
      <div className="w-full bg-white rounded-2xl border border-border-light overflow-hidden shadow-sm">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Personel</th>
              <th>Verdiği Toplam Damga</th>
              <th>Oluşturulma Tarihi</th>
              <th>Durum</th>
              <th className="text-right">İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {filteredStaff.length > 0 ? (
              filteredStaff.map((s) => {
                const initial = s.name ? s.name.charAt(0).toUpperCase() : 'P';
                return (
                  <tr key={s.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gold/10 text-gold-dark font-bold text-xs flex items-center justify-center border border-gold/20">
                          {initial}
                        </div>
                        <span className="font-semibold">{s.name}</span>
                      </div>
                    </td>
                    <td className="font-semibold">{s.totalStampsGiven || 0}</td>
                    <td className="text-xs text-coffee-500 font-medium">{formatDate(toDate(s.createdAt))}</td>
                    <td>
                      {/* Radix Switch for active/passive */}
                      <Switch.Root
                        checked={s.isActive}
                        onCheckedChange={() => handleToggleActive(s.id, s.isActive)}
                        className="w-11 h-6 bg-coffee-200 rounded-full relative shadow-inner focus:outline-none transition-colors duration-200"
                      >
                        <Switch.Thumb className="block w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                      </Switch.Root>
                    </td>
                    <td className="text-right">
                      <button
                        onClick={() => setSelectedStaff(s)}
                        className="p-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-all border border-red-500/10"
                        title="Personeli Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="text-center py-12 text-coffee-400 font-medium">
                  Personel kaydı bulunmuyor.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Delete staff AlertDialog confirmation */}
      {selectedStaff && (
        <AlertDialog.Root open={true} onOpenChange={(open) => !open && setSelectedStaff(null)}>
          <AlertDialog.Portal>
            <AlertDialog.Overlay className="fixed inset-0 bg-coffee-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <AlertDialog.Content className="w-full max-w-sm bg-coffee-50 rounded-2xl p-6 border border-border-gold/30 shadow-2xl relative focus:outline-none">
                <div className="flex gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 flex-shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <AlertDialog.Title className="text-sm font-bold text-coffee-950">
                      Personeli Sil
                    </AlertDialog.Title>
                    <AlertDialog.Description className="text-xs text-coffee-500 mt-1">
                      {selectedStaff.name} adlı personeli sistemden kalıcı olarak kaldırmak istediğinize emin misiniz? Bu işlem geri alınamaz.
                    </AlertDialog.Description>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-border-light">
                  <AlertDialog.Cancel
                    onClick={() => setSelectedStaff(null)}
                    className="px-4 py-2 bg-white border border-border-light rounded-xl text-xs font-bold text-coffee-600 hover:bg-coffee-100 transition-all focus:outline-none"
                    disabled={isDeleting}
                  >
                    Vazgeç
                  </AlertDialog.Cancel>
                  <AlertDialog.Action
                    onClick={handleDeleteStaff}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all focus:outline-none"
                    disabled={isDeleting}
                  >
                    {isDeleting ? 'Siliniyor...' : 'Evet, Sil'}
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
