import Link from 'fumadocs-core/link';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

export function Cards({ children }: { children: ReactNode }) {
  return <div className="post-links">{children}</div>;
}

interface CardProps {
  title: ReactNode;
  href?: string;
  description?: ReactNode;
  children?: ReactNode;
}

/** A place to go next, or a point worth its own line. */
export function Card({ title, href, description, children }: CardProps) {
  const body = (
    <>
      <span className="post-link-title">
        {title}
        {href && <ArrowRight aria-hidden="true" />}
      </span>
      {(description || children) && (
        <span className="post-link-text">
          {description}
          {children}
        </span>
      )}
    </>
  );
  return href ? (
    <Link data-card="" href={href} className="post-link">
      {body}
    </Link>
  ) : (
    <div className="post-link">{body}</div>
  );
}
