import Link from 'next/link';
import { fetchReleases } from '@/lib/releases';
import { RELEASES_URL } from '@/lib/release-urls';

/**
 * One line on the docs home: which API version is current and what it brought.
 * Left out when GitHub cannot be read. The fetch revalidates every 5 minutes.
 */
export async function LatestReleaseRow() {
  const result = await fetchReleases();
  if (result.status !== 'ok') return null;
  const latest = result.releases.find((release) => !release.prerelease);
  if (!latest) return null;

  return (
    <p className="mt-9 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-lg">
      <Link
        href={latest.href}
        className="decoration-primary underline decoration-2 underline-offset-4"
      >
        {latest.version}
        {latest.headline && `: ${latest.headline}`}
      </Link>
      {latest.breaking && <span>Contains breaking changes</span>}
      <time
        dateTime={latest.date ?? undefined}
        className="text-muted-foreground"
      >
        {latest.dateLabel}
      </time>
      <Link
        href={RELEASES_URL}
        className="underline underline-offset-4 md:ml-auto"
      >
        All releases
      </Link>
    </p>
  );
}
