import FumadocsLink from 'fumadocs-core/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Row {
  href: string;
  title: string;
  text?: string;
  /** Set in the margin: a date, or what kind of thing this is. */
  margin?: ReactNode;
}

/** A ruled list where the whole line is the link. For anything there are many of. */
export function RowList({ rows }: { rows: Row[] }) {
  return (
    <ul className="border-foreground border-t-[1.5px]">
      {rows.map((row) => (
        <li key={row.href} className="border-hairline-strong border-b">
          {/* Addresses come from Fumadocs and already carry the locale. */}
          <FumadocsLink
            href={row.href}
            prefetch={false}
            className={cn(
              'group hover:bg-primary hover:text-primary-foreground -mx-4 grid gap-x-[3vw] gap-y-2 rounded-md px-4 py-6 transition-colors md:py-7',
              row.margin
                ? 'md:grid-cols-[10rem_1.35fr_1fr]'
                : 'md:grid-cols-[1.35fr_1fr]',
            )}
          >
            {row.margin && (
              <span className="text-muted-foreground text-base group-hover:text-current md:pt-2">
                {row.margin}
              </span>
            )}
            <span className="font-display text-[1.75rem] leading-[1.06] tracking-tight text-balance md:text-[2.25rem]">
              {row.title}
            </span>
            {row.text && (
              <span className="text-lg leading-snug text-pretty md:pt-1.5">
                {row.text}
              </span>
            )}
          </FumadocsLink>
        </li>
      ))}
    </ul>
  );
}
