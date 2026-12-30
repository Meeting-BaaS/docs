import type { TableOfContents } from 'fumadocs-core/toc';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Callout } from '@/components/article/callout';
import { DocsPage } from '@/components/article/docs-page';

interface ReleaseFrameProps {
  title: ReactNode;
  description?: ReactNode;
  /** After the section name, above the title. */
  meta?: ReactNode;
  toc?: TableOfContents;
  /** Address used for the previous and next page. Release pages bring their own. */
  url?: string;
  children: ReactNode;
}

/**
 * The same page content files get, for the release routes that are rendered
 * from live GitHub data instead.
 */
export function ReleaseFrame({ meta, ...props }: ReleaseFrameProps) {
  return (
    <DocsPage
      above={
        <>
          <Link href="/api-v2">API v2</Link>
          {meta}
        </>
      }
      {...props}
    />
  );
}

/** Shown in place of the list when GitHub could not be read. */
export function ReleasesUnavailable() {
  return (
    <Callout type="warn" title="Release notes are temporarily unavailable">
      We could not reach GitHub to load the release notes. Please refresh the
      page in a few minutes.
    </Callout>
  );
}
