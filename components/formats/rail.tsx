'use client';

import Link from 'fumadocs-core/link';
import { Sparkles } from 'lucide-react';
import { LogoMark } from '@/components/brand';
import { askAI } from '@/components/shell/ask-ai';
import { GitHubMark } from '@/components/shell/github-mark';
import { GITHUB_URL } from '@/components/shell/links';
import { useSection } from '@/components/shell/section-tabs';
import { ThemeButton } from '@/components/shell/theme-button';
import type { Section } from '@/lib/sections';

const SHORT: Record<string, string> = {
  'typescript-sdk': 'SDK',
  'mcp-servers': 'MCP',
  'speaking-bots': 'Speaking',
  'self-hosting': 'Self host',
  'bring-your-own-storage': 'Storage',
  api: 'API v1',
};

/** Workbench: the sections, down the left edge of the window. */
export function Rail({ sections }: { sections: Section[] }) {
  const here = useSection(sections);
  return (
    <nav aria-label="Sections" className="only-workbench rail">
      <Link href="/" aria-label="Docs home" className="rail-mark">
        <LogoMark className="size-9" />
      </Link>
      {sections.map((section) => (
        <Link
          key={section.url}
          href={section.url}
          title={section.title}
          aria-current={section === here ? 'true' : undefined}
          className="rail-item"
        >
          {section.icon}
          {SHORT[section.slug] ?? section.title}
        </Link>
      ))}
      <button
        type="button"
        className="rail-item rail-end"
        aria-haspopup="dialog"
        onClick={() => askAI()}
      >
        <Sparkles aria-hidden="true" />
        Ask AI
      </button>
      <a href={GITHUB_URL} aria-label="GitHub" className="rail-item">
        <GitHubMark />
      </a>
      <ThemeButton
        label="Switch between light and dark"
        className="rail-item"
      />
    </nav>
  );
}
