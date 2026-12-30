import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface CalloutProps {
  title?: ReactNode;
  type?: string;
  className?: string;
  children?: ReactNode;
}

const LOUD = new Set(['warn', 'warning', 'error']);

/** An aside. Warnings sit on teal so they are not skimmed past. */
export function Callout({
  title,
  type = 'info',
  className,
  children,
}: CalloutProps) {
  return (
    <aside
      className={cn(
        'post-aside',
        LOUD.has(type) ? 'tone-teal' : 'bg-surface-2',
        className,
      )}
    >
      {title && <p className="post-aside-title">{title}</p>}
      {children}
    </aside>
  );
}
