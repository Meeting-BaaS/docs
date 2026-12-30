import Link from 'next/link';
import { LogoMark } from '@/components/brand';

/** Logo and name. Scrolls away with the page; the dock stays. */
export function Masthead() {
  return (
    <header className="masthead">
      <Link href="/">
        <LogoMark className="size-11" />
        <span>
          Meeting BaaS <b>Docs</b>
        </span>
      </Link>
    </header>
  );
}
