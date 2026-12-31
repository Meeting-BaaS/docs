'use client';

import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Search } from 'lucide-react';

/** Workbench: search sits on top of the page list. */
export function SideSearch() {
  const { setOpenSearch } = useSearchContext();
  return (
    <div className="only-workbench side-search">
      <button
        type="button"
        className="search-box"
        aria-haspopup="dialog"
        onClick={() => setOpenSearch(true)}
      >
        <Search aria-hidden="true" />
        <span>Search</span>
        <kbd>⌘K</kbd>
      </button>
    </div>
  );
}
