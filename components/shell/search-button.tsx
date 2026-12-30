'use client';

import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Search } from 'lucide-react';

/** The docs home's way into search. */
export function SearchButton() {
  const { setOpenSearch } = useSearchContext();
  return (
    <button
      type="button"
      className="home-search"
      aria-haspopup="dialog"
      onClick={() => setOpenSearch(true)}
    >
      <Search aria-hidden="true" className="size-5.5" />
      Find a page, or ask a question
      <kbd className="max-sm:hidden">⌘K</kbd>
    </button>
  );
}
