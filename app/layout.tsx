import { AskAIHost } from '@/components/shell/ask-ai';
import { Header } from '@/components/shell/header';
import { Rail } from '@/components/shell/rail';
import { inter, jetBrainsMono } from '@/lib/fonts';
import { baseUrl, createMetadata } from '@/lib/metadata';
import { getSections } from '@/lib/sections';
import { source } from '@/lib/source';
import '@/styles/globals.css';
import '@/styles/workbench.css';
import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';

export const metadata = createMetadata({
  title: {
    template: '%s | Meeting BaaS',
    default: 'Meeting BaaS',
  },
  description: 'Deploy AI for video meetings through a single unified API.',
  metadataBase: baseUrl,
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#1a2120' },
    { media: '(prefers-color-scheme: light)', color: '#f4f9f8' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const sections = getSections();
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetBrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">
        <Providers>
          <Header tree={source.pageTree} sections={sections} />
          <Rail sections={sections} />
          {children}
          <AskAIHost />
        </Providers>
      </body>
    </html>
  );
}
