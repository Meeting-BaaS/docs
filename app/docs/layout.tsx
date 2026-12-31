import 'katex/dist/katex.min.css';
import type { ReactNode } from 'react';
import { Masthead } from '@/components/formats/masthead';
import { SideSearch } from '@/components/formats/side-search';
import { Contents } from '@/components/shell/contents';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <Masthead />
      <div className="docs-frame docs-shell">
        <div className="docs-side" data-scroll>
          <SideSearch />
          <Contents tree={source.pageTree} />
        </div>
        {children}
      </div>
    </>
  );
}
