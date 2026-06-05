import { Timestamp } from 'firebase/firestore';
import { z } from 'zod';

// ========================================
// FIRESTORE DATA MODELS
// ========================================

export interface Customer {
  id?: string;
  name: string;
  phone: string;
  email: string;
  stamps: number;
  totalVisits: number;
  lastVisit: Timestamp | null;
  rewardsClaimed: number;
  birthday?: Timestamp | null;
  referralCode: string;
  cardCode: string; // Secure code for in-store usage
  referredBy?: string;
  referralCount: number;
  referredBonusPaid?: boolean;
  fcmToken?: string;
  pushEnabled: boolean;
  isDeleted: boolean;
  createdAt: Timestamp;
}

export interface Staff {
  id?: string;
  name: string;
  pin: string; // SHA-256 hashed
  totalStampsGiven: number;
  isActive: boolean;
  createdAt: Timestamp;
}

export interface StampLog {
  id?: string;
  customerId: string;
  staffId: string;
  staffName?: string;
  customerName?: string;
  timestamp: Timestamp;
  type: 'stamp' | 'reward_claimed' | 'manual_adjustment';
  adminNote?: string;
}

export interface Settings {
  stampsRequired: number;
  rewardDescription: string;
  businessName: string;
  businessPhone: string;
  googleMapsUrl: string;
  referralBonus: number;
  whatsappConfig?: WhatsAppConfig;
  emailConfig?: EmailConfig;
  twilioConfig?: TwilioConfig;
}

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  smsSender: string;
  whatsappSender: string;
}

export interface WhatsAppConfig {
  senderId: string;
  provider: string;
  apiKey: string;
}

export interface EmailConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
}

export interface RewardCode {
  id?: string;
  code: string;
  customerId: string;
  customerName: string;
  rewardId: string;
  rewardTitle: string;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  isUsed: boolean;
  usedAt?: Timestamp;
  usedByStaffId?: string;
}

export interface Campaign {
  id?: string;
  message: string;
  channel: 'whatsapp' | 'email' | 'push' | 'all';
  segment: 'inactive_14_days' | 'no_rewards' | 'all_customers' | 'custom';
  sentCount: number;
  targetCount: number;
  status: 'draft' | 'sent' | 'failed';
  createdAt: Timestamp;
}

export interface Feedback {
  id?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  rating: number;
  message?: string;
  isRead: boolean;
  createdAt: Timestamp;
}

// ========================================
// ZOD VALIDATION SCHEMAS
// ========================================

export const phoneSchema = z.string()
  .min(10, 'Telefon numarası geçersiz')
  .max(18, 'Telefon numarası geçersiz')
  .regex(/^0?5[\d\s]+$/, 'Geçerli bir telefon numarası girin (05XX XXX XX XX)');

export const customerRegisterSchema = z.object({
  name: z.string().min(2, 'Ad en az 2 karakter olmalı').max(50, 'Ad en fazla 50 karakter olabilir'),
  phone: phoneSchema,
  email: z.string().email('Geçerli bir e-posta adresi girin'),
  birthday: z.string().optional(),
  referralCode: z.string().optional(),
});

export const staffSchema = z.object({
  name: z.string().min(2, 'Ad en az 2 karakter olmalı'),
  pin: z.string().length(4, 'PIN 4 haneli olmalı').regex(/^\d{4}$/, 'PIN sadece rakamlardan oluşmalı'),
});

export const settingsSchema = z.object({
  businessName: z.string().min(1, 'İşletme adı zorunlu'),
  businessPhone: z.string().optional(),
  stampsRequired: z.number().min(3, 'En az 3 damga').max(20, 'En fazla 20 damga'),
  rewardDescription: z.string().min(1, 'Ödül açıklaması zorunlu'),
  referralBonus: z.number().min(1, 'En az 1 bonus').max(5, 'En fazla 5 bonus'),
  googleMapsUrl: z.string().url('Geçerli bir URL girin').optional().or(z.literal('')),
});

export const adminLoginSchema = z.object({
  username: z.string().min(1, 'Kullanıcı adı zorunlu'),
  password: z.string().min(1, 'Şifre zorunlu'),
});

export const feedbackSchema = z.object({
  rating: z.number().min(1).max(5),
  message: z.string().optional(),
});

// ========================================
// DEFAULT VALUES
// ========================================

export const DEFAULT_SETTINGS: Settings = {
  stampsRequired: 10,
  rewardDescription: 'Bedava Kahve ☕',
  businessName: 'Rexx Coffee',
  businessPhone: '',
  googleMapsUrl: '',
  referralBonus: 2,
};

export const SEGMENT_LABELS: Record<string, string> = {
  all_customers: 'Tüm Müşteriler',
  inactive_14_days: '14+ Gündür Aktif Olmayanlar',
  no_rewards: 'Hiç Ödül Kazanmayanlar',
  custom: 'Özel Segment',
};

export const CHANNEL_LABELS: Record<string, string> = {
  push: 'Push Bildirim',
  whatsapp: 'WhatsApp',
  email: 'E-posta',
  all: 'Tüm Kanallar',
};

export const RATING_LABELS = ['', 'Kötü', 'Fena değil', 'İyi', 'Çok iyi', 'Mükemmel'];
