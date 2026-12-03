import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './globals.css';
import { unit } from '@/lib/unit';

export const metadata: Metadata = {
  title: { default: unit.appName, template: `%s · ${unit.appName}` },
  description: `Gestão da Unidade ${unit.unitName} — Clube de Desbravadores Esperança.`,
  icons: { icon: unit.assets.icon, apple: unit.assets.appleIcon },
  // Aberto pela tela inicial do iPhone: tela cheia, com o nome curto da unidade
  appleWebApp: { capable: true, title: unit.unitName, statusBarStyle: 'black-translucent' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: unit.palette.abyss,
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-unit={unit.key}>
      <body className="min-h-dvh">
        {children}
        <Toaster
          theme="dark"
          position="top-center"
          toastOptions={{
            style: { background: unit.palette.graphite, border: `1px solid ${unit.palette.metal}`, color: unit.palette.ice },
          }}
        />
      </body>
    </html>
  );
}
