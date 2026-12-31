'use client';

import { usePathname } from 'fumadocs-core/framework';
import Link from 'fumadocs-core/link';
import type { Root } from 'fumadocs-core/page-tree';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { List, Menu, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LogoMark } from '@/components/brand';
import { askAI } from '@/components/shell/ask-ai';
import { OUTSIDE_LINKS, SIGN_UP_URL } from '@/components/shell/links';
import { useSection } from '@/components/shell/section-tabs';
import { ThemeButton } from '@/components/shell/theme-button';
import type { Section } from '@/lib/sections';
import { SectionMap } from './section-map';

interface Heading {
  id: string;
  text: string;
  deep: boolean;
}

const readHeadings = (): Heading[] =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '.docs-page .prose-article :is(h2, h3)[id]',
    ),
  ].map((heading) => ({
    id: heading.id,
    text: heading.textContent ?? '',
    deep: heading.tagName === 'H3',
  }));

/** Dock: all navigation at the bottom, where a call keeps its controls. */
export function Dock({ tree, sections }: { tree: Root; sections: Section[] }) {
  const index = useRef<HTMLDialogElement>(null);
  const outline = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const here = useSection(sections);
  const { setOpenSearch } = useSearchContext();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<string>();
  const [headings, setHeadings] = useState<Heading[]>([]);

  useEffect(() => {
    index.current?.close();
    outline.current?.hidePopover();
  }, [pathname]);

  const section = shown ?? here?.url ?? sections[0]?.url;

  return (
    <div className="only-dock">
      <nav aria-label="Documentation" className="dock">
        <Link href="/" aria-label="Docs home" className="dock-mark">
          <LogoMark className="size-9" />
        </Link>
        <button
          type="button"
          className="dock-item"
          aria-haspopup="dialog"
          onClick={() => {
            setShown(undefined);
            setOpen(true);
            index.current?.showModal();
          }}
        >
          <Menu aria-hidden="true" />
          <span>{here?.title ?? 'Menu'}</span>
        </button>
        {pathname !== '/' && (
          <button
            type="button"
            className="dock-item"
            popoverTarget="dock-outline"
          >
            <List aria-hidden="true" />
            <span className="dock-wide">On this page</span>
          </button>
        )}
        <button
          type="button"
          className="dock-item"
          aria-haspopup="dialog"
          onClick={() => setOpenSearch(true)}
        >
          <Search aria-hidden="true" />
          <span className="dock-wide">Search</span>
        </button>
        <button
          type="button"
          className="dock-item"
          aria-haspopup="dialog"
          onClick={() => askAI()}
        >
          <Sparkles aria-hidden="true" />
          <span className="dock-wide">Ask AI</span>
        </button>
        <ThemeButton
          label="Switch between light and dark"
          className="dock-item dock-theme"
        />
        <a href={SIGN_UP_URL} className="dock-key">
          Get an API key
        </a>
      </nav>

      <div
        ref={outline}
        id="dock-outline"
        popover="auto"
        className="dock-outline"
        onToggle={(event) => {
          if (event.newState === 'open') setHeadings(readHeadings());
        }}
      >
        <p>On this page</p>
        {headings.length === 0 && <span>This page has no headings.</span>}
        <ul>
          {headings.map((heading) => (
            <li key={heading.id} data-deep={heading.deep || undefined}>
              <a
                href={`#${heading.id}`}
                onClick={() => outline.current?.hidePopover()}
              >
                {heading.text}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <dialog
        ref={index}
        aria-label="All documentation"
        className="dock-index tone-ink"
        onClose={() => setOpen(false)}
      >
        {open && (
          <div className="dock-index-body">
            <button
              type="button"
              aria-label="Close"
              className="dock-close"
              onClick={() => index.current?.close()}
            >
              <X aria-hidden="true" />
            </button>
            <div>
              <ul className="dock-sections">
                {sections.map(({ url, title }) => (
                  <li key={url}>
                    <button
                      type="button"
                      aria-pressed={url === section}
                      onClick={() => setShown(url)}
                    >
                      {title}
                    </button>
                  </li>
                ))}
              </ul>
              <ul className="dock-outside">
                {OUTSIDE_LINKS.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.title}</a>
                  </li>
                ))}
              </ul>
            </div>
            {section && <SectionMap tree={tree} section={section} />}
          </div>
        )}
      </dialog>
    </div>
  );
}
