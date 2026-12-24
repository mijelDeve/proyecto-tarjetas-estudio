import type { Metadata, Viewport } from 'next';
import { Public_Sans } from 'next/font/google';
import { Notificaciones } from '@/compartido/interfaz/notificaciones';
import { SCRIPT_DEL_TEMA } from '@/compartido/interfaz/tema';
import './globals.css';

const publicSans = Public_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--fuente-public-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Tarjetas', template: '%s · Tarjetas' },
  description: 'Repasa cada tarjeta justo antes de olvidarla.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f7f4' },
    { media: '(prefers-color-scheme: dark)', color: '#121315' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={publicSans.variable} suppressHydrationWarning>
      <head>
        {/* Aplica el tema elegido antes de pintar, para que no parpadee */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DEL_TEMA }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Notificaciones />
      </body>
    </html>
  );
}
