import Link from 'next/link';
import { Print } from '@/components/print/print';
import { LatestReleaseRow } from '@/components/releases/latest-release-row';
import { AREAS, FEATURED, START_HERE } from './home-data';
import { Masthead } from './masthead';

/** Dock: opens like meetingbaas.com, then lists everything in large type. */
export function DockHome() {
  return (
    <div className="only-dock">
      <Masthead />
      <main className="dock-home">
        <section className="dock-hero">
          <div>
            <h1>Put a bot in a meeting</h1>
            <p>
              One API across Zoom, Google Meet and Microsoft Teams. Start with a
              single POST.
            </p>
            <Link href={START_HERE[0].href} className="dock-start">
              {START_HERE[0].title}
            </Link>
          </div>
          <div aria-hidden="true" className="dock-print">
            <Print picture="bass" />
          </div>
        </section>
        <ul className="dock-list">
          {[FEATURED, ...AREAS].map((area) => (
            <li key={area.href}>
              <Link href={area.href}>
                <strong>{area.title.replace('Meeting BaaS ', '')}</strong>
                <span>{area.body}</span>
              </Link>
            </li>
          ))}
        </ul>
        <LatestReleaseRow />
      </main>
    </div>
  );
}
