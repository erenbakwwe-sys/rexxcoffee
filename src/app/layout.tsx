import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';

export const metadata: Metadata = {
  title: 'Rexx Coffee — Premium Sadakat Kartı',
  description: 'Rexx Coffee dijital sadakat kartı. Kahve al, pul topla, ödül kazan! Premium müşteri deneyimi.',
  keywords: ['rexx coffee', 'sadakat kartı', 'loyalty card', 'kahve', 'ödül', 'pul toplama'],
  authors: [{ name: 'Rexx Coffee' }],
  openGraph: {
    title: 'Rexx Coffee — Premium Sadakat Kartı',
    description: 'Kahve al, pul topla, ödül kazan! Rexx Coffee dijital sadakat programı.',
    type: 'website',
    locale: 'tr_TR',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Rexx Coffee',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#000000',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <ToastProvider>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
