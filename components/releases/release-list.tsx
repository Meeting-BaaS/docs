import Link from 'next/link';
import type { Release } from '@/lib/releases';
import { SECTION_META, SECTION_ORDER } from '@/lib/release-sections';

/** What a reader has to know before upgrading. */
export function ReleaseTags({
  release,
}: {
  release: Pick<Release, 'breaking' | 'deprecations' | 'prerelease'>;
}) {
  return (
    <>
      {release.breaking && (
        <span className="release-tag">
          {SECTION_META.breaking.emoji} Breaking changes
        </span>
      )}
      {release.deprecations && (
        <span className="release-tag">
          {SECTION_META.deprecations.emoji} Deprecations
        </span>
      )}
      {release.prerelease && <span className="release-tag">Pre-release</span>}
    </>
  );
}

/** "3 new, 2 improved, 4 fixed" for a release. */
export function sectionCounts(release: Pick<Release, 'sections'>): string {
  return SECTION_ORDER.flatMap((key) => {
    const count = release.sections.find((item) => item.key === key)?.count ?? 0;
    return count ? [`${count} ${SECTION_META[key].label.toLowerCase()}`] : [];
  }).join(', ');
}

function monthOf(release: Release): string {
  if (!release.date) return 'Unreleased';
  const date = new Date(release.date);
  if (Number.isNaN(date.getTime())) return 'Unreleased';
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function groupByMonth(
  releases: Release[],
): { month: string; releases: Release[] }[] {
  const groups: { month: string; releases: Release[] }[] = [];
  for (const release of releases) {
    const month = monthOf(release);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.releases.push(release);
    else groups.push({ month, releases: [release] });
  }
  return groups;
}

/** Every release, newest first, grouped by month. */
export function ReleaseList({ releases }: { releases: Release[] }) {
  return (
    <div className="not-prose">
      {groupByMonth(releases).map((group) => (
        <section key={group.month} className="mt-14">
          <h2 className="mb-5">{group.month}</h2>
          <ol className="!list-none !p-0">
            {group.releases.map((release) => (
              <li key={release.slug} className="!m-0 !p-0">
                <Link data-card="" href={release.href} className="release">
                  <span>
                    <strong>{release.version}</strong>
                    <time
                      dateTime={release.date ?? undefined}
                      className="text-muted-foreground mt-2 block text-base"
                    >
                      {release.dateLabel}
                    </time>
                  </span>
                  <span className="grid justify-items-start gap-2">
                    <ReleaseTags release={release} />
                    {release.headline && (
                      <span className="text-xl leading-snug font-semibold">
                        {release.headline}
                      </span>
                    )}
                    {release.summary && <span>{release.summary}</span>}
                    <span className="text-muted-foreground text-base">
                      {sectionCounts(release)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
