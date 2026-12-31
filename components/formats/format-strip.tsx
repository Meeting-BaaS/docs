'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';
import { FORMAT_EVENT, FORMAT_KEY, FORMATS, type FormatId } from './formats';

function subscribe(onChange: () => void) {
  window.addEventListener(FORMAT_EVENT, onChange);
  return () => window.removeEventListener(FORMAT_EVENT, onChange);
}

const current = () => document.documentElement.dataset.format;

function choose(format: FormatId) {
  document.documentElement.dataset.format = format;
  try {
    localStorage.setItem(FORMAT_KEY, format);
  } catch {
    // Storage is blocked; the address still carries the choice.
  }
  const url = new URL(window.location.href);
  url.searchParams.set('format', format);
  window.history.replaceState(window.history.state, '', url);
  window.dispatchEvent(new Event(FORMAT_EVENT));
}

/** Preview only: switches the page being read between the formats. */
export function FormatStrip() {
  const format = useSyncExternalStore(subscribe, current, () => undefined);

  // If React ever redraws <html>, the choice made by the script is lost.
  useLayoutEffect(() => {
    if (current()) return;
    const saved =
      new URLSearchParams(window.location.search).get('format') ??
      localStorage.getItem(FORMAT_KEY);
    const known = FORMATS.find(({ id }) => id === saved);
    document.documentElement.dataset.format = known?.id ?? 'dock';
    window.dispatchEvent(new Event(FORMAT_EVENT));
  });

  return (
    <div role="group" aria-label="Docs format" className="format-strip">
      <span>Compare formats</span>
      {FORMATS.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={format === id}
          onClick={() => choose(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
