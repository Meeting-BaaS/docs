import type { ReactNode } from 'react';

/** Numbered in CSS, so the numbers are always right. */
export function Steps({ children }: { children: ReactNode }) {
  return <div className="post-steps">{children}</div>;
}

export function Step({ children }: { children: ReactNode }) {
  return <div className="post-step">{children}</div>;
}
