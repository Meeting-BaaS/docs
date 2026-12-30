'use client';

import { usePathname } from 'fumadocs-core/framework';
import Link from 'fumadocs-core/link';
import type { Root } from 'fumadocs-core/page-tree';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Menu, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { LogoMark } from '@/components/brand';
import type { Section } from '@/lib/sections';
import { askAI } from './ask-ai';
import { Contents } from './contents';
import { OUTSIDE_LINKS, SIGN_UP_URL } from './links';
import { ThemeButton } from './theme-button';

interface DockProps {
  tree: Root;
  sections: Section[];
}

/**
 * The same controls as meetingbaas.com, at the bottom of every page: menu,
 * search, the AI and the theme.
 */
export function Dock({ tree, sections }: DockProps) {
  const index = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const { setOpenSearch } = useSearchContext();

  useEffect(() => {
    index.current?.close();
  }, [pathname]);

  return (
    <>
      <nav aria-label="Main" className="dock">
        <Link href="/" aria-label="Documentation home" className="dock-mark">
          <LogoMark className="size-9" />
        </Link>
        <button
          type="button"
          className="dock-item"
          aria-haspopup="dialog"
          onClick={() => index.current?.showModal()}
        >
          <Menu aria-hidden="true" className="size-4.5" />
          Menu
        </button>
        <button
          type="button"
          className="dock-item"
          aria-haspopup="dialog"
          onClick={() => setOpenSearch(true)}
        >
          <Search aria-hidden="true" className="size-4.5" />
          Search
          <kbd className="max-md:hidden">⌘K</kbd>
        </button>
        <button
          type="button"
          className="dock-item"
          aria-haspopup="dialog"
          onClick={() => askAI()}
        >
          <Sparkles aria-hidden="true" className="size-4.5 max-sm:hidden" />
          Ask AI
        </button>
        <ThemeButton
          label="Switch between light and dark"
          className="dock-item dock-icon max-sm:hidden"
        />
        <a href={SIGN_UP_URL} className="dock-key max-md:hidden">
          Get an API key
        </a>
      </nav>

      <dialog ref={index} aria-label="All documentation" className="site-index">
        <div className="page-container">
          <ul className="site-index-main">
            {sections.map((section) => (
              <li key={section.url}>
                <Link href={section.url}>{section.title}</Link>
              </li>
            ))}
          </ul>
          <Contents tree={tree} sections={sections} />
          <div className="site-index-foot">
            <ul>
              {OUTSIDE_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.title}</a>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2">
              <ThemeButton
                label="Switch between light and dark"
                className="dock-item dock-icon"
              />
              <a href={SIGN_UP_URL} className="dock-key">
                Get an API key
              </a>
            </div>
          </div>
        </div>
        <form method="dialog" className="site-index-close">
          <button type="submit">
            <X aria-hidden="true" className="size-4.5" />
            Close
          </button>
        </form>
      </dialog>
    </>
  );
}
