'use client';

import type { TOCItemType } from 'fumadocs-core/toc';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

interface TableOfContentsProps {
  items: TOCItemType[];
  label?: string;
  className?: string;
}

/** What is in the article. The heading being read is marked in teal. */
export function TableOfContents({
  items,
  label = 'On this page',
  className,
}: TableOfContentsProps) {
  const [active, setActive] = useState<string | null>(null);

  // The heading being read is the last one that has reached the top.
  useEffect(() => {
    const mark = () => {
      let current: string | null = null;
      for (const { url } of items) {
        const heading = document.getElementById(url.slice(1));
        if (heading && heading.getBoundingClientRect().top < 170) {
          current = heading.id;
        }
      }
      setActive(current);
    };
    mark();
    window.addEventListener('scroll', mark, { passive: true });
    return () => window.removeEventListener('scroll', mark);
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav aria-label={label} className={cn('text-sm', className)}>
      <p className="mb-3 font-semibold">{label}</p>
      <ul className="border-hairline-strong border-l">
        {items.map((item) => {
          const isActive = active === item.url.replace('#', '');
          return (
            <li key={item.url}>
              <a
                href={item.url}
                aria-current={isActive ? 'location' : undefined}
                className={cn(
                  '-ml-px block border-l-2 border-transparent py-1.5 pl-4 leading-snug transition-colors',
                  item.depth > 2 && 'pl-7',
                  isActive
                    ? 'border-primary text-foreground font-medium'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
