import Link from 'next/link';
import { Print } from '@/components/print/print';

export default function NotFound() {
  return (
    <main className="page-container home-hero">
      <div>
        <h1>No page here</h1>
        <p className="text-muted-foreground mt-4 max-w-xl text-lg leading-relaxed">
          It may have moved, or the address has a typo. Press <kbd>⌘K</kbd> to
          search, or go to the{' '}
          <Link href="/" className="underline underline-offset-4">
            documentation home
          </Link>
          .
        </p>
      </div>
      <div aria-hidden="true" className="home-print">
        <Print picture="word:404" />
      </div>
    </main>
  );
}
