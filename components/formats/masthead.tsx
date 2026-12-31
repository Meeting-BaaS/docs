import Link from 'next/link';
import { LogoMark } from '@/components/brand';
import { GitHubMark } from '@/components/shell/github-mark';
import { GITHUB_URL } from '@/components/shell/links';

/** Dock: the name on the page, as on meetingbaas.com. It scrolls away. */
export function Masthead() {
  return (
    <header className="only-dock masthead">
      <Link href="/">
        <LogoMark className="size-11" />
        <span>Meeting BaaS</span>
        <small>Docs</small>
      </Link>
      <a href={GITHUB_URL} aria-label="GitHub" className="bar-button bar-icon">
        <GitHubMark />
      </a>
    </header>
  );
}
