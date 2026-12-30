'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

interface ThemeButtonProps {
  label: string;
  className?: string;
}

/** One press switches between light and dark. CSS picks the icon, so nothing flashes. */
export function ThemeButton({ label, className }: ThemeButtonProps) {
  const { setTheme, resolvedTheme } = useTheme();

  const toggle = () => {
    const change = () => setTheme(resolvedTheme === 'light' ? 'dark' : 'light');
    if (!document.startViewTransition) {
      change();
      return;
    }
    const root = document.documentElement;
    root.style.viewTransitionName = 'theme-transition';
    document.startViewTransition(change).finished.finally(() => {
      root.style.viewTransitionName = '';
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      className={className}
    >
      <Sun aria-hidden="true" className="size-4.5 dark:hidden" />
      <Moon aria-hidden="true" className="hidden size-4.5 dark:block" />
    </button>
  );
}
