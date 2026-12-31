'use client';

import { usePathname } from 'fumadocs-core/framework';
import Link from 'fumadocs-core/link';
import type { Root } from 'fumadocs-core/page-tree';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { ChevronDown, Search, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LogoMark } from '@/components/brand';
import { askAI } from '@/components/shell/ask-ai';
import { SIGN_UP_URL } from '@/components/shell/links';
import { useSection } from '@/components/shell/section-tabs';
import { ThemeButton } from '@/components/shell/theme-button';
import type { Section } from '@/lib/sections';
import { SectionMap } from './section-map';

/** The older API and the rarest guide share one menu, so the bar stays one line. */
const IN_BAR = 5;

/** Handbook: each section drops down as a full-width table of contents. */
export function HandbookBar({
  tree,
  sections,
}: {
  tree: Root;
  sections: Section[];
}) {
  const bar = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const here = useSection(sections);
  const { setOpenSearch } = useSearchContext();
  const [open, setOpen] = useState<string>();

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(undefined);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(undefined);
    };
    const onPress = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setOpen(undefined);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPress);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPress);
    };
  }, [open]);

  const more = sections.slice(IN_BAR);
  const toggle = (id: string) => setOpen(open === id ? undefined : id);

  return (
    <header ref={bar} className="only-handbook book-bar">
      <div className="book-row">
        <Link href="/" className="docs-brand">
          <LogoMark className="size-8" />
          <span>Meeting BaaS</span>
        </Link>
        <nav aria-label="Sections">
          {sections.slice(0, IN_BAR).map((section) => (
            <button
              key={section.url}
              type="button"
              aria-expanded={open === section.url}
              aria-current={section === here ? 'true' : undefined}
              onClick={() => toggle(section.url)}
            >
              {section.title}
              <ChevronDown aria-hidden="true" />
            </button>
          ))}
          {more.length > 0 && (
            <button
              type="button"
              aria-expanded={open === 'more'}
              aria-current={here && more.includes(here) ? 'true' : undefined}
              onClick={() => toggle('more')}
            >
              More
              <ChevronDown aria-hidden="true" />
            </button>
          )}
        </nav>
        <div className="docs-actions">
          <button
            type="button"
            aria-label="Search the docs"
            aria-haspopup="dialog"
            className="bar-button bar-icon"
            onClick={() => setOpenSearch(true)}
          >
            <Search aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Ask AI"
            aria-haspopup="dialog"
            className="bar-button bar-icon"
            onClick={() => askAI()}
          >
            <Sparkles aria-hidden="true" />
          </button>
          <ThemeButton
            label="Switch between light and dark"
            className="bar-button bar-icon"
          />
          <a href={SIGN_UP_URL} className="bar-key">
            Get an API key
          </a>
        </div>
      </div>
      {open && (
        <div className="book-menu">
          {open === 'more' ? (
            more.map((section) => (
              <div key={section.url}>
                <h2>{section.title}</h2>
                <SectionMap tree={tree} section={section.url} brief />
              </div>
            ))
          ) : (
            <SectionMap tree={tree} section={open} />
          )}
        </div>
      )}
    </header>
  );
}
