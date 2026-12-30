'use client';

import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

const Active = createContext<{ value: string; id: string }>({
  value: '',
  id: '',
});
const CHANGED = 'post-tabs';

interface TabListProps {
  items: string[];
  /** Tabs that share a group switch together. */
  groupId?: string;
  /** Remember the choice for the next visit. */
  persist?: boolean;
  children: ReactNode;
}

export function TabList({
  items,
  groupId,
  persist = false,
  children,
}: TabListProps) {
  const [value, setValue] = useState(items[0] ?? '');
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();

  useEffect(() => {
    if (!groupId) return;
    const follow = (choice: string | null) => {
      if (choice && items.includes(choice)) setValue(choice);
    };
    if (persist) {
      try {
        follow(localStorage.getItem(groupId));
      } catch {
        // Storage can be blocked; the first tab is a fine default.
      }
    }
    const listen = (event: Event) => {
      const { detail } = event as CustomEvent<{
        groupId: string;
        value: string;
      }>;
      if (detail.groupId === groupId) follow(detail.value);
    };
    window.addEventListener(CHANGED, listen);
    return () => window.removeEventListener(CHANGED, listen);
  }, [groupId, persist]);

  const choose = (next: string) => {
    setValue(next);
    if (!groupId) return;
    if (persist) {
      try {
        localStorage.setItem(groupId, next);
      } catch {
        // Not remembered, still switched.
      }
    }
    window.dispatchEvent(
      new CustomEvent(CHANGED, { detail: { groupId, value: next } }),
    );
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step =
      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (items.indexOf(value) + step + items.length) % items.length;
    choose(items[next] ?? value);
    buttons.current[next]?.focus();
  };

  return (
    <div className="post-tabs">
      <div role="tablist">
        {items.map((item, index) => (
          <button
            key={item}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${index}`}
            aria-controls={`${id}-panel`}
            aria-selected={item === value}
            tabIndex={item === value ? 0 : -1}
            onClick={() => choose(item)}
            onKeyDown={onKeyDown}
          >
            {item}
          </button>
        ))}
      </div>
      <Active value={{ value, id }}>
        <div
          role="tabpanel"
          id={`${id}-panel`}
          aria-labelledby={`${id}-tab-${items.indexOf(value)}`}
        >
          {children}
        </div>
      </Active>
    </div>
  );
}

export function TabPanel({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  const active = useContext(Active);
  // Kept in the page while hidden, so search engines and find-in-page see it.
  return <div hidden={active.value !== value}>{children}</div>;
}
