'use client';

import { FrameworkProvider, type Framework } from 'fumadocs-core/framework';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { RELEASES_URL } from '@/lib/release-urls';

/**
 * The address as readers see it, for everything that marks the current page.
 *
 * Pages are built under `/docs` and served without it (the rewrites in
 * next.config.ts), so on the server the address still carries that prefix.
 * Left in, the contents would be built for the wrong page.
 *
 * Release pages (`/api-v2/releases/<version>`) come from GitHub and are not in
 * the page tree, so they count as the releases index: the API v2 contents stay
 * in place with "Releases" marked.
 */
function usePublicPathname(): string {
  const pathname = usePathname().replace(/^\/docs(?=\/|$)/, '') || '/';
  return pathname.startsWith(`${RELEASES_URL}/`) ? RELEASES_URL : pathname;
}

export function PublicPathnameProvider({ children }: { children: ReactNode }) {
  return (
    <FrameworkProvider
      usePathname={usePublicPathname}
      useRouter={useRouter}
      useParams={useParams}
      // Same components fumadocs' own NextProvider passes; only the types differ.
      Link={Link as unknown as Framework['Link']}
      Image={Image as unknown as Framework['Image']}
    >
      {children}
    </FrameworkProvider>
  );
}
