import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface CalloutProps {
  title?: ReactNode;
  type?: string;
  className?: string;
  children?: ReactNode;
}

const KINDS: Record<string, { icon: typeof Info; kind: string }> = {
  warn: { icon: TriangleAlert, kind: 'warn' },
  warning: { icon: TriangleAlert, kind: 'warn' },
  error: { icon: CircleX, kind: 'error' },
  success: { icon: CircleCheck, kind: 'info' },
};

/** An aside. The bar and the mark say how much it matters. */
export function Callout({
  title,
  type = 'info',
  className,
  children,
}: CalloutProps) {
  const { icon: Icon, kind } = KINDS[type] ?? { icon: Info, kind: 'info' };
  return (
    <aside data-kind={kind} className={cn('post-aside', className)}>
      <Icon aria-hidden="true" />
      <div>
        {title && <p className="post-aside-title">{title}</p>}
        {children}
      </div>
    </aside>
  );
}
