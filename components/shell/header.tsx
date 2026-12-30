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
import { GitHubMark } from './github-mark';
import { GITHUB_URL, OUTSIDE_LINKS, SIGN_UP_URL } from './links';
import { SectionTabs, useSection } from './section-tabs';
import { ThemeButton } from './theme-button';

interface HeaderProps {
  tree: Root;
  sections: Section[];
}

/**
 * Always at the top: search in the middle, the sections underneath. On small
 * screens the second row opens the same navigation as a panel.
 */
export function Header({ tree, sections }: HeaderProps) {
  const menu = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const current = useSection(sections);
  const { setOpenSearch } = useSearchContext();

  useEffect(() => {
    menu.current?.close();
  }, [pathname]);

  return (
    <header className="docs-header">
      <div className="docs-frame docs-bar">
        <Link href="/" className="docs-brand">
          <LogoMark className="size-8" />
          <span>Meeting BaaS</span>
          <small>Docs</small>
        </Link>
        <button
          type="button"
          className="search-box"
          aria-haspopup="dialog"
          onClick={() => setOpenSearch(true)}
        >
          <Search aria-hidden="true" />
          <span>Search the docs</span>
          <kbd>⌘K</kbd>
        </button>
        <div className="docs-actions">
          <button
            type="button"
            className="bar-button"
            aria-haspopup="dialog"
            onClick={() => askAI()}
          >
            <Sparkles aria-hidden="true" />
            Ask AI
          </button>
          <a
            href={GITHUB_URL}
            aria-label="GitHub"
            className="bar-button bar-icon max-md:hidden"
          >
            <GitHubMark />
          </a>
          <ThemeButton
            label="Switch between light and dark"
            className="bar-button bar-icon"
          />
          <a href={SIGN_UP_URL} className="bar-key max-md:hidden">
            Get an API key
          </a>
        </div>
      </div>

      <nav aria-label="Sections" className="docs-frame max-lg:hidden">
        <SectionTabs sections={sections} />
      </nav>
      <button
        type="button"
        className="docs-frame menu-row lg:hidden"
        aria-haspopup="dialog"
        onClick={() => menu.current?.showModal()}
      >
        <Menu aria-hidden="true" />
        Menu
        {current && <span>{current.title}</span>}
      </button>

      <dialog
        ref={menu}
        aria-label="Documentation menu"
        className="side-panel menu-panel"
        onClick={(event) => {
          if (event.target === menu.current) menu.current?.close();
        }}
      >
        <div className="panel-head">
          <p>Documentation</p>
          <button
            type="button"
            aria-label="Close"
            className="bar-button bar-icon"
            onClick={() => menu.current?.close()}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="menu-body" data-scroll>
          <SectionTabs sections={sections} />
          <Contents tree={tree} />
          <ul className="menu-links">
            {OUTSIDE_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.title}</a>
              </li>
            ))}
          </ul>
          <a href={SIGN_UP_URL} className="bar-key">
            Get an API key
          </a>
        </div>
      </dialog>
    </header>
  );
}
