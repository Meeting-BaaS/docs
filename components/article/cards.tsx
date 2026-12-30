import Link from 'fumadocs-core/link';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

export function Cards({ children }: { children: ReactNode }) {
  return <div className="cards">{children}</div>;
}

interface CardProps {
  title: ReactNode;
  href?: string;
  description?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
}

/** A place to go next, or a point worth its own box. */
export function Card({ title, href, description, icon, children }: CardProps) {
  const body = (
    <>
      <span className="card-title">
        {/* Some pages name an icon instead of drawing it; there is none to show. */}
        {typeof icon !== 'string' && icon}
        {title}
        {href && <ArrowRight aria-hidden="true" className="card-arrow" />}
      </span>
      {(description || children) && (
        <span className="card-text">
          {description}
          {children}
        </span>
      )}
    </>
  );
  return href ? (
    <Link data-card="" href={href} className="card">
      {body}
    </Link>
  ) : (
    <div className="card">{body}</div>
  );
}
