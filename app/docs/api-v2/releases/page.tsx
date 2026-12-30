import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Callout } from '@/components/article/callout';
import {
  ReleaseFrame,
  ReleasesUnavailable,
} from '@/components/releases/release-frame';
import { ReleaseList } from '@/components/releases/release-list';
import { createMetadata } from '@/lib/metadata';
import { SECTION_META } from '@/lib/release-sections';
import {
  fetchReleases,
  type Release,
  RELEASES_URL,
  VERSIONING_URL,
} from '@/lib/releases';

// Rendered from the live GitHub Releases of the API repository; the data is
// re-read every RELEASES_REVALIDATE seconds, so there is no build step.
// Must be a literal: Next reads segment config statically. Keep in step with RELEASES_REVALIDATE.
export const revalidate = 300;

const description =
  'Every Meeting BaaS API v2 release, newest first, with breaking changes and deprecations called out.';

export const metadata: Metadata = createMetadata({
  title: 'Releases',
  description,
  openGraph: { url: '/api-v2/releases' },
});

/** The three things people open this page to check. */
function Overview({ releases }: { releases: Release[] }) {
  const stable = releases.filter((release) => !release.prerelease);
  const latest = stable[0] ?? releases[0];
  const latestBreaking = stable.find((release) => release.breaking);
  const thisYear = new Date().getUTCFullYear();
  const shippedThisYear = stable.filter(
    (release) =>
      release.date && new Date(release.date).getUTCFullYear() === thisYear,
  ).length;

  return (
    <dl className="not-prose grid gap-6 sm:grid-cols-3">
      <Fact label="Latest" note={latest.dateLabel}>
        <Link href={latest.href}>{latest.version}</Link>
      </Fact>
      <Fact
        label={`Shipped in ${thisYear}`}
        note={`${releases.length} releases in total`}
      >
        {shippedThisYear}
      </Fact>
      <Fact
        label="Last breaking change"
        note={latestBreaking?.dateLabel ?? 'None so far'}
      >
        {latestBreaking ? (
          <Link href={latestBreaking.href}>{latestBreaking.version}</Link>
        ) : (
          'None'
        )}
      </Fact>
    </dl>
  );
}

function Fact({
  label,
  note,
  children,
}: {
  label: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <div className="border-foreground border-t-[1.5px] pt-3">
      <dt>{label}</dt>
      <dd className="font-display my-1 text-4xl tracking-tight">{children}</dd>
      <dd className="text-muted-foreground text-base">{note}</dd>
    </div>
  );
}

export default async function ReleasesPage() {
  const result = await fetchReleases();
  if (result.status === 'error') {
    console.error(`[releases] ${result.message}`);
  }

  return (
    <ReleaseFrame title="Releases" description={description} url={RELEASES_URL}>
      {result.status !== 'ok' ? (
        <ReleasesUnavailable />
      ) : result.releases.length === 0 ? (
        <Callout type="info" title="No releases published yet">
          Release notes appear here as soon as the first version is published.
        </Callout>
      ) : (
        <>
          <Overview releases={result.releases} />
          <p>
            Read straight from the API&apos;s GitHub releases, so a new version
            shows up here within minutes of shipping. The{' '}
            <Link href={VERSIONING_URL}>versioning policy</Link> explains what a
            version number means and how {SECTION_META.breaking.emoji} breaking
            changes and {SECTION_META.deprecations.emoji} deprecations are
            announced.
          </p>
          <ReleaseList releases={result.releases} />
        </>
      )}
    </ReleaseFrame>
  );
}
