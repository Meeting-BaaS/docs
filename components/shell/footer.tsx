import { LogoMark } from '@/components/brand';
import { getSections } from '@/lib/sections';
import Link from 'next/link';
import { OUTSIDE_LINKS } from './links';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-container">
        <div className="flex items-center gap-4">
          <LogoMark className="size-14" />
          <p className="font-display text-3xl tracking-tight md:text-4xl">
            Meeting BaaS
          </p>
        </div>
        <div className="mt-10 grid gap-8 border-t border-current/25 pt-8 text-lg md:grid-cols-2">
          <ul className="flex flex-wrap gap-x-7 gap-y-2">
            {getSections().map((section) => (
              <li key={section.url}>
                <Link href={section.url} className="hover:underline">
                  {section.title}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="flex flex-wrap gap-x-7 gap-y-2 md:justify-end">
            {OUTSIDE_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="hover:underline">
                  {link.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-10">© {new Date().getFullYear()} SAS SPOKE</p>
      </div>
    </footer>
  );
}
