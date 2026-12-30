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
        if (heading && heading.getBoundingClientRect().top < 140) {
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
    <nav aria-label={label} className={cn('text-base', className)}>
      <ul className="border-foreground border-t-[1.5px]">
        {items.map((item) => {
          const isActive = active === item.url.replace('#', '');
          return (
            <li key={item.url} className="border-hairline border-b">
              <a
                href={item.url}
                aria-current={isActive ? 'location' : undefined}
                className={cn(
                  'block rounded-sm py-2 pr-2 leading-snug transition-[background,padding] duration-200',
                  item.depth > 2 && 'text-muted-foreground',
                  isActive
                    ? 'bg-primary text-primary-foreground px-3'
                    : 'hover:bg-surface-2 hover:px-3',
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
