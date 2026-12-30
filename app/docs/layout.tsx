import 'katex/dist/katex.min.css';
import type { ReactNode } from 'react';
import { Contents } from '@/components/shell/contents';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="docs-frame docs-shell">
      <div className="docs-side" data-scroll>
        <Contents tree={source.pageTree} />
      </div>
      {children}
    </div>
  );
}
