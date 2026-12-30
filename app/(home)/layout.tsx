import type { ReactNode } from 'react';
import { Footer } from '@/components/shell/footer';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-var(--head))] flex-col">
      {children}
      <Footer />
    </div>
  );
}
