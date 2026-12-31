import type { TableOfContents as Toc } from 'fumadocs-core/toc';
import { findNeighbour } from 'fumadocs-core/page-tree';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { source } from '@/lib/source';
import { TableOfContents } from './toc';

interface DocsPageProps {
  title: ReactNode;
  description?: ReactNode;
  /** What this page belongs to, above the title. */
  above?: ReactNode;
  toc?: Toc;
  /** Endpoints: no contents on the right, the example takes that place. */
  full?: boolean;
  /** Address used to find the previous and next page. Leave out to show neither. */
  url?: string;
  editUrl?: string;
  updated?: Date;
  children: ReactNode;
}

/** One page of documentation: its title, its text, and where to go from there. */
export function DocsPage({
  title,
  description,
  above,
  toc = [],
  full = false,
  url,
  editUrl,
  updated,
  children,
}: DocsPageProps) {
  const { previous, next } = url
    ? findNeighbour(source.pageTree, url)
    : { previous: undefined, next: undefined };
  const hasToc = !full && toc.length > 1;
  const chapters = toc.filter((item) => item.depth === 2);

  return (
    <main className="docs-page" data-full={full || undefined}>
      <article className="min-w-0">
        <header className="docs-head">
          {above && <p className="docs-above">{above}</p>}
          <h1>{title}</h1>
          {description && <p className="docs-lead">{description}</p>}
          {hasToc && chapters.length > 1 && (
            <nav aria-label="On this page" className="head-toc">
              <p>On this page</p>
              <ol>
                {chapters.map((item) => (
                  <li key={item.url}>
                    <a href={item.url}>{item.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </header>
        <div className="prose-article">{children}</div>
        <footer className="docs-foot">
          {(editUrl || updated) && (
            <p>
              {editUrl && <a href={editUrl}>Edit this page on GitHub</a>}
              {updated && (
                <span>
                  Last updated{' '}
                  {new Intl.DateTimeFormat('en-US', {
                    dateStyle: 'long',
                    timeZone: 'UTC',
                  }).format(updated)}
                </span>
              )}
            </p>
          )}
          {(previous || next) && (
            <nav aria-label="Previous and next page">
              {previous ? (
                <Link href={previous.url}>
                  <ArrowLeft aria-hidden="true" />
                  <span>{previous.name}</span>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link href={next.url}>
                  <span>{next.name}</span>
                  <ArrowRight aria-hidden="true" />
                </Link>
              )}
            </nav>
          )}
        </footer>
      </article>
      {hasToc && (
        <aside className="docs-toc">
          <TableOfContents items={toc} />
        </aside>
      )}
    </main>
  );
}
