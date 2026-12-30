import type { ReactNode } from 'react';

export function Folds({ children }: { children: ReactNode }) {
  return <div className="post-folds">{children}</div>;
}

interface FoldProps {
  title: ReactNode;
  id?: string;
  children: ReactNode;
}

/** Opens without any script. */
export function Fold({ title, id, children }: FoldProps) {
  return (
    <details id={id}>
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}
