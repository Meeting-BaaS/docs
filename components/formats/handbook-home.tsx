import Link from 'next/link';
import { Print } from '@/components/print/print';
import { getSections } from '@/lib/sections';
import { source } from '@/lib/source';
import { SectionMap } from './section-map';

/** Handbook: a cover, then the table of contents. */
export function HandbookHome() {
  return (
    <main className="only-handbook book-home">
      <section className="book-cover">
        <div>
          <h1>The meeting bot handbook</h1>
          <p>
            Everything for putting a bot in a Zoom, Google Meet or Microsoft
            Teams call and getting the recording back.
          </p>
        </div>
        <div aria-hidden="true">
          <Print picture="bass" tone="teal" />
        </div>
      </section>
      <div className="book-contents">
        {getSections().map((section) => (
          <section key={section.url} className="chapter">
            <h2>
              <Link href={section.url}>{section.title}</Link>
            </h2>
            <SectionMap tree={source.pageTree} section={section.url} brief />
          </section>
        ))}
      </div>
    </main>
  );
}
