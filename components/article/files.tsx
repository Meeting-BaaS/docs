import type { ReactNode } from 'react';

/** A folder drawn as text. */
export function Files({ children }: { children: ReactNode }) {
  return <div className="post-files">{children}</div>;
}

interface FolderProps {
  name: string;
  defaultOpen?: boolean;
  children?: ReactNode;
}

export function Folder({ name, defaultOpen, children }: FolderProps) {
  return (
    <details open={defaultOpen}>
      <summary>{name}/</summary>
      <div>{children}</div>
    </details>
  );
}

export function File({ name }: { name: string }) {
  return <p>{name}</p>;
}
