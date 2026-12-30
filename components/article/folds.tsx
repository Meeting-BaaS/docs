import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

export function Folds({ children }: { children: ReactNode }) {
  return <div className="post-folds">{children}</div>;
}

interface FoldProps {
  title: ReactNode;
  id?: string;
  icon?: ReactNode;
  children: ReactNode;
}

/** Opens without any script. */
export function Fold({ title, id, icon, children }: FoldProps) {
  return (
    <details id={id}>
      <summary>
        {icon}
        {title}
        <ChevronDown aria-hidden="true" className="fold-arrow" />
      </summary>
      <div>{children}</div>
    </details>
  );
}
