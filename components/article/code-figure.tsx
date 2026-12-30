'use client';

import { Check, Copy } from 'lucide-react';
import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';

interface CodeFigureProps extends Omit<ComponentProps<'pre'>, 'title'> {
  title?: string;
  /** Set by the highlighter; not shown. */
  icon?: ReactNode;
}

/** What the reader would type: the code without the notes laid over it. */
function plainCode(pre: HTMLPreElement | null): string {
  const copy = pre?.cloneNode(true) as HTMLElement | undefined;
  copy
    ?.querySelectorAll('.nd-copy-ignore')
    .forEach((note) => note.replaceWith('\n'));
  return copy?.textContent ?? '';
}

/** A code sample. On ink in both themes, with its file name and a way to copy it. */
export function CodeFigure({
  title,
  icon: _icon,
  children,
  className: _className,
  ...props
}: CodeFigureProps) {
  const code = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plainCode(code.current));
      setCopied(true);
    } catch {
      // Copying was refused; the text can still be selected.
    }
  };

  const Icon = copied ? Check : Copy;

  return (
    <figure className="post-code tone-ink not-prose">
      {title && <figcaption>{title}</figcaption>}
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'Copied' : 'Copy'}
      >
        <Icon aria-hidden="true" className="size-4.5" />
      </button>
      {/* Focusable, so long lines can be scrolled from the keyboard. */}
      <pre ref={code} {...props} tabIndex={0}>
        {children}
      </pre>
    </figure>
  );
}
