import type { ReactNode } from 'react';
import { Footer } from '@/components/shell/footer';
import { Masthead } from '@/components/shell/masthead';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <Masthead />
      {children}
      <Footer />
    </>
  );
}
