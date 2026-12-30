'use client';
import { RootProvider } from 'fumadocs-ui/provider/next';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import { PublicPathnameProvider } from '@/components/shell/public-pathname';

// Cmd+K: finds pages by name, and passes questions on to the AI.
const SearchDialog = dynamic(() => import('@/components/shell/find'), {
  ssr: false,
});

export function Providers({ children }: { children: ReactNode }) {
  return (
    <RootProvider
      search={{ SearchDialog }}
      theme={{ defaultTheme: 'dark', disableTransitionOnChange: true }}
    >
      <PublicPathnameProvider>{children}</PublicPathnameProvider>
    </RootProvider>
  );
}
