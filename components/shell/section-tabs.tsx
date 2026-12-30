'use client';

import { usePathname } from 'fumadocs-core/framework';
import Link from 'fumadocs-core/link';
import type { Section } from '@/lib/sections';

export function useSection(sections: Section[]): Section | undefined {
  const pathname = usePathname();
  return sections.find(
    ({ url }) => pathname === url || pathname.startsWith(`${url}/`),
  );
}

/** The sections of the documentation. The one being read is underlined. */
export function SectionTabs({ sections }: { sections: Section[] }) {
  const current = useSection(sections);
  return (
    <ul className="section-tabs">
      {sections.map((section) => (
        <li key={section.url}>
          <Link
            href={section.url}
            aria-current={section === current ? 'true' : undefined}
          >
            {section.icon}
            {section.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
