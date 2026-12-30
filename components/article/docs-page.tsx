import type { TableOfContents as Toc } from 'fumadocs-core/toc';
import { findNeighbour } from 'fumadocs-core/page-tree';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { PictureName } from '@/components/print/pictures';
import { Print } from '@/components/print/print';
import { source } from '@/lib/source';
import { TableOfContents } from './toc';

interface DocsPageProps {
  title: ReactNode;
  description?: ReactNode;
  /** What this page belongs to, above the title. */
  above?: ReactNode;
  /** Opens the page on teal with this picture beside the title. */
  cover?: PictureName;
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
  cover,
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

  return (
    <main className="docs-page" data-full={full || undefined}>
      <article className="min-w-0">
        <header
          className={cover ? 'docs-head tone-teal' : 'docs-head'}
          data-cover={cover ? true : undefined}
        >
          <div className="min-w-0">
            {above && <p className="docs-above">{above}</p>}
            <h1>{title}</h1>
            {description && <p className="docs-lead">{description}</p>}
          </div>
          {cover && (
            <div aria-hidden="true" className="docs-print">
              <Print picture={cover} tone="teal" />
            </div>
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
