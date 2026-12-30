'use client';

import type { SharedProps } from 'fumadocs-ui/components/dialog/search';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PageEntry } from '@/app/api/pages/route';
import { askAI } from './ask-ai';
import { MethodName } from './method-name';

const LIMIT = 9;

let pages: Promise<PageEntry[]> | undefined;

function loadPages(): Promise<PageEntry[]> {
  pages ??= fetch('/api/pages').then((response) => {
    if (!response.ok) throw new Error(`Page list: ${response.status}`);
    return response.json();
  });
  pages.catch(() => {
    pages = undefined;
  });
  return pages;
}

/** Every typed word has to appear; titles that start with the query come first. */
function match(all: PageEntry[], query: string): PageEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const found: Array<{ page: PageEntry; score: number }> = [];
  for (const page of all) {
    const title = page.title.toLowerCase();
    const rest =
      `${page.section} ${page.url} ${page.method ?? ''}`.toLowerCase();
    if (!words.every((word) => title.includes(word) || rest.includes(word)))
      continue;
    let score = words.filter((word) => title.includes(word)).length * 10;
    if (title.startsWith(words.join(' '))) score += 20;
    if (page.url.startsWith('/api-v2')) score += 5;
    if (page.url.startsWith('/transcript-seeker')) score -= 20;
    found.push({ page, score });
  }
  return found
    .sort(
      (a, b) => b.score - a.score || a.page.title.length - b.page.title.length,
    )
    .slice(0, LIMIT)
    .map((item) => item.page);
}

/** Cmd+K. Finds a page by name, and hands anything else to the AI. */
export default function Find({ open, onOpenChange }: SharedProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const [all, setAll] = useState<PageEntry[]>([]);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState(0);

  const results = useMemo(() => match(all, query), [all, query]);
  const asking = query.trim().length > 0;
  const count = results.length + (asking ? 1 : 0);

  useEffect(() => {
    if (!open) {
      dialog.current?.close();
      return;
    }
    if (!dialog.current?.open) dialog.current?.showModal();
    loadPages().then(setAll, () => undefined);
  }, [open]);

  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [chosen]);

  const run = (index: number) => {
    const page = results[index];
    onOpenChange(false);
    if (page) router.push(page.url);
    else if (asking) askAI(query.trim());
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!count) return;
      setChosen(
        (chosen + (event.key === 'ArrowDown' ? 1 : -1) + count) % count,
      );
    } else if (event.key === 'Enter' && count) {
      event.preventDefault();
      run(chosen);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Search the docs"
      className="find tone-flood"
      onClose={() => onOpenChange(false)}
      onClick={(event) => {
        if (event.target === dialog.current) onOpenChange(false);
      }}
    >
      <div className="find-body">
        <input
          type="text"
          role="combobox"
          aria-label="Search the docs"
          aria-expanded={count > 0}
          aria-controls="find-results"
          aria-activedescendant={count ? `find-${chosen}` : undefined}
          placeholder="Find a page, or ask a question"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setChosen(0);
          }}
          onKeyDown={onKeyDown}
        />
        <ul ref={list} id="find-results" role="listbox" aria-label="Results">
          {results.map((page, index) => (
            <li
              key={page.url}
              id={`find-${index}`}
              role="option"
              aria-selected={index === chosen}
              onMouseMove={() => setChosen(index)}
              onClick={() => run(index)}
            >
              <span>{page.title}</span>
              {page.method && <MethodName method={page.method} />}
              <small>{page.section}</small>
              <ArrowRight aria-hidden="true" />
            </li>
          ))}
          {asking && (
            <li
              id={`find-${results.length}`}
              role="option"
              aria-selected={chosen === results.length}
              onMouseMove={() => setChosen(results.length)}
              onClick={() => run(results.length)}
            >
              <span>Ask AI: “{query.trim()}”</span>
              <small>Answers from these docs</small>
              <Sparkles aria-hidden="true" />
            </li>
          )}
        </ul>
      </div>
    </dialog>
  );
}
