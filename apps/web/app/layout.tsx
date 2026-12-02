import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'ALPHAS SYSTEM', template: '%s · ALPHAS SYSTEM' },
  description: 'Gestão da Unidade Alphas — Clube de Desbravadores Esperança.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#080B10',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">
        {children}
        <Toaster
          theme="dark"
          position="top-center"
          toastOptions={{
            style: { background: '#151B24', border: '1px solid #303B49', color: '#F1F5F9' },
          }}
        />
      </body>
    </html>
  );
}
