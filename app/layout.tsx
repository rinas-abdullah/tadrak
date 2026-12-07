import type { Metadata, Viewport } from 'next';
import { Alexandria } from 'next/font/google';
import Link from 'next/link';
import './globals.css';
import brand from '@/lib/brand.json';

const alexandria = Alexandria({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-alexandria', display: 'swap' });

export const metadata: Metadata = {
  title: 'تَدراك',
  description: 'قبل أن يصبح الخلاف قضية. حوّل اتفاق واتساب إلى اتفاق واضح بإصدارات وأدلة محفوظة.',
  openGraph: { title: 'تَدراك', description: 'قبل أن يصبح الخلاف قضية.', images: ['/logo.png'], locale: 'ar_SA' },
  };
export const viewport: Viewport = { themeColor: brand.palette['bg-deep'], width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={alexandria.variable}>
      <body className="font-sans antialiased">
        <header className="no-print sticky top-0 z-30 border-b border-line/25 bg-bg-deep/75 backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
            <Link href="/" className="flex min-h-[44px] items-center" aria-label="تَدراك: الرئيسية">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-wordmark-on-dark.png" alt="تَدراك" width={532} height={191} className="h-8 w-auto" />
            </Link>
            <Link href="/new" className="btn-primary btn-sm">+ اتفاق جديد</Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">{children}</main>
        <footer className="no-print pb-8 text-center text-xs text-muted/80">تَدراك لا يقدّم استشارة قانونية</footer>
      </body>
    </html>
  );
}
