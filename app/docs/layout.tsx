import 'katex/dist/katex.min.css';
import type { ReactNode } from 'react';
import { Contents } from '@/components/shell/contents';
import { Masthead } from '@/components/shell/masthead';
import { getSections } from '@/lib/sections';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="docs-shell">
      <div className="docs-side" data-scroll>
        <Masthead />
        <Contents tree={source.pageTree} sections={getSections()} />
      </div>
      {children}
    </div>
  );
}
