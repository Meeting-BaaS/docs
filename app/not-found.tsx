import { Print } from '@/components/print/print';
import { Masthead } from '@/components/shell/masthead';
import { SearchButton } from '@/components/shell/search-button';

export default function NotFound() {
  return (
    <>
      <Masthead />
      <main className="page-container home-hero">
        <div>
          <h1>No page here</h1>
          <p className="mt-7 max-w-[28em] text-xl leading-relaxed md:text-[1.4rem]">
            It may have moved, or the address has a typo. Searching is the
            quickest way to find it.
          </p>
          <SearchButton />
        </div>
        <div aria-hidden="true" className="home-print">
          <Print picture="word:404" />
        </div>
      </main>
    </>
  );
}
