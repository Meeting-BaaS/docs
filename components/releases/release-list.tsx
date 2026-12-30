import Link from 'next/link';
import { cn } from '@/lib/cn';
import type { Release } from '@/lib/releases';
import { SECTION_META, SECTION_ORDER } from '@/lib/release-sections';

export function ReleaseBadge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: 'breaking' | 'deprecation' | 'prerelease';
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase',
        tone === 'breaking' && SECTION_META.breaking.chip,
        tone === 'deprecation' && SECTION_META.deprecations.chip,
        tone === 'prerelease' && SECTION_META.other.chip,
      )}
    >
      {children}
    </span>
  );
}

export function ReleaseBadges({
  release,
}: {
  release: Pick<Release, 'breaking' | 'deprecations' | 'prerelease'>;
}) {
  return (
    <>
      {release.breaking && (
        <ReleaseBadge tone="breaking">
          <span aria-hidden>{SECTION_META.breaking.emoji}</span> Breaking
        </ReleaseBadge>
      )}
      {release.deprecations && (
        <ReleaseBadge tone="deprecation">
          <span aria-hidden>{SECTION_META.deprecations.emoji}</span>{' '}
          Deprecations
        </ReleaseBadge>
      )}
      {release.prerelease && (
        <ReleaseBadge tone="prerelease">
          <span aria-hidden>🧪</span> Pre-release
        </ReleaseBadge>
      )}
    </>
  );
}

/** "✨ 3 new · ⚡ 2 improved · 🐛 4 fixed" for a release. */
export function SectionChips({
  release,
  className,
}: {
  release: Pick<Release, 'sections'>;
  className?: string;
}) {
  const chips = SECTION_ORDER.map((key) => ({
    meta: SECTION_META[key],
    count: release.sections.find((s) => s.key === key)?.count ?? 0,
  })).filter((chip) => chip.count > 0);
  if (chips.length === 0) return null;
  return (
    <ul className={cn('not-prose flex flex-wrap gap-1.5', className)}>
      {chips.map(({ meta, count }) => (
        <li
          key={meta.key}
          className={cn(
            'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium',
            meta.chip,
          )}
          title={`${count} ${meta.label.toLowerCase()}`}
        >
          <span aria-hidden>{meta.emoji}</span>
          <span className="tabular-nums">{count}</span>
          <span>{meta.label.toLowerCase()}</span>
        </li>
      ))}
    </ul>
  );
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

function ReleaseCard({
  release,
  latest,
}: {
  release: Release;
  latest: boolean;
}) {
  return (
    <li className="relative pl-8">
      {/* timeline dot */}
      <span
        aria-hidden
        className={cn(
          'ring-fd-background absolute top-5 left-0 size-3 -translate-x-1/2 rounded-full ring-4',
          release.breaking
            ? 'bg-red-500'
            : release.prerelease
              ? 'bg-fd-muted-foreground'
              : 'bg-fd-primary',
          latest &&
            'shadow-[0_0_0_6px_color-mix(in_oklab,var(--color-fd-primary)_25%,transparent)]',
        )}
      />
      <Link
        data-card=""
        href={release.href}
        className={cn(
          'group border-fd-border bg-fd-card/60 block rounded-lg border p-4 no-underline transition-colors',
          'hover:border-fd-primary hover:bg-fd-card',
          release.breaking && 'border-red-500/30',
        )}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-fd-foreground font-mono text-lg font-semibold tracking-tight">
            {release.version}
          </span>
          {latest && (
            <span className="bg-fd-primary text-fd-primary-foreground rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
              Latest
            </span>
          )}
          <ReleaseBadges release={release} />
          <time
            dateTime={release.date ?? undefined}
            className="text-fd-muted-foreground ml-auto text-xs"
          >
            {release.dateLabel}
          </time>
        </div>
        {release.headline && (
          <p className="text-fd-foreground mt-2 text-[15px] leading-snug font-medium">
            {release.headline}
          </p>
        )}
        {release.summary && (
          <p className="text-fd-muted-foreground mt-1.5 text-sm leading-relaxed">
            {release.summary}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <SectionChips release={release} />
          <span className="text-fd-primary ml-auto text-xs font-medium opacity-0 transition-opacity group-hover:opacity-100">
            Read the notes →
          </span>
        </div>
      </Link>
    </li>
  );
}

/** Timeline of API releases, newest first, grouped by month. */
export function ReleaseList({ releases }: { releases: Release[] }) {
  const groups = groupByMonth(releases);
  const latest = releases.find((release) => !release.prerelease) ?? releases[0];
  return (
    <div className="not-prose my-6">
      {groups.map((group) => (
        <section key={group.month} className="mb-8 last:mb-0">
          <h2 className="meta bg-fd-background sticky top-[var(--head)] z-[1] mb-3 w-full py-2">
            {group.month}
          </h2>
          <ol className="border-fd-border space-y-4 border-l">
            {group.releases.map((release) => (
              <ReleaseCard
                key={release.slug}
                release={release}
                latest={release === latest}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
