import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/article/cards';
import { Print } from '@/components/print/print';
import { LatestReleaseRow } from '@/components/releases/latest-release-row';
import { AREAS, FEATURED, START_HERE } from './home-data';

export function CurrentHome() {
  return (
    <main className="only-current page-container pb-16">
      <section className="home-hero">
        <div>
          <p className="meta mb-3">Documentation</p>
          <h1>Everything you need to put a bot in a meeting</h1>
          <p className="text-muted-foreground mt-4 text-lg">
            One API across Zoom, Google Meet and Microsoft Teams.
          </p>
          <p className="text-muted-foreground mt-4 text-[15px]">
            Press <kbd>⌘K</kbd> to search, or ask the AI anything about these
            docs.
          </p>
        </div>
        <div aria-hidden="true" className="home-print">
          <Print picture="bass" />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {START_HERE.map((step) => (
          <Card
            key={step.n}
            href={step.href}
            title={
              <>
                <span className="text-(--primary-text)">{step.n}</span>
                {step.title}
              </>
            }
            description={step.body}
          />
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {/* v2 is what we want people to read. It takes the full first row. It
            also holds links to releases, so its title is the link, stretched
            over the card. */}
        <div data-featured="" className="card sm:col-span-2 lg:col-span-3">
          <span className="meta text-(--primary-text)">Start here</span>
          <span className="card-title">
            {FEATURED.icon}
            <Link
              href={FEATURED.href}
              className="card-link after:absolute after:inset-0"
            >
              {FEATURED.title}
            </Link>
            <ArrowRight aria-hidden="true" className="card-arrow" />
          </span>
          <span className="card-text">{FEATURED.body}</span>
          <LatestReleaseRow className="mt-3" />
        </div>
        {AREAS.map((area) => (
          <Card
            key={area.href}
            href={area.href}
            icon={area.icon}
            title={area.title}
            description={area.body}
          />
        ))}
      </div>
    </main>
  );
}
