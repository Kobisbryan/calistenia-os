import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { AppShell } from '@/components/layout/app-shell';
import { AppStoreProvider } from '@/lib/store/app-store';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'monospace'],
});

const isGithubPages = process.env.GITHUB_PAGES === 'true';
const siteUrl = 'https://kobisbryan.github.io/calistenia-os/';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Calistenia // OS — Treino, Desgaste em 3 Eixos e Periodização',
    template: '%s | Calistenia // OS',
  },
  description:
    'Plataforma web/PWA de calistenia com motor de desgaste nos 3 eixos (Muscular, Articular/Tendíneo e Neural), individualização MEV/MAV/MRV, periodização de longo prazo e árvore de habilidades.',
  keywords: [
    'calistenia',
    'treino de calistenia',
    'periodização calistenia',
    'planche',
    'front lever',
    'handstand',
    'muscle-up',
    'gestão de fadiga',
    'MEV MAV MRV',
    'skill tree calistenia',
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    url: siteUrl,
    siteName: 'Calistenia // OS',
    title: 'Calistenia // OS — Plataforma de Treinamento e Gestão de Desgaste',
    description:
      'Planeje rotinas de calistenia com análise de desgaste Muscular, Articular e Neural, periodização de longo prazo e Árvore de Habilidades interativa.',
  },
  manifest: isGithubPages ? '/calistenia-os/manifest.json' : '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CalisOS',
  },
};

export const viewport: Viewport = {
  themeColor: '#0B0E11',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`dark ${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans antialiased">
        <AppStoreProvider>
          <AppShell>{children}</AppShell>
        </AppStoreProvider>
      </body>
    </html>
  );
}
