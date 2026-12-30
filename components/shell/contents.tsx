'use client';

import { usePathname } from 'fumadocs-core/framework';
import Link from 'fumadocs-core/link';
import { findPath } from 'fumadocs-core/page-tree';
import type { Folder, Node, Root } from 'fumadocs-core/page-tree';
import { ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Section } from '@/lib/sections';
import { cn } from '@/lib/cn';

interface ContentsProps {
  tree: Root;
  sections: Section[];
}

const holds = (node: Node, url: string): boolean =>
  node.type === 'page'
    ? node.url === url
    : node.type === 'folder' &&
      (node.index?.url === url ||
        node.children.some((child) => holds(child, url)));

/** The pages of the section being read, and the way to the other sections. */
export function Contents({ tree, sections }: ContentsProps) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);

  const root = useMemo(() => {
    const path = findPath(
      tree.children,
      (node) => node.type === 'page' && node.url === pathname,
    );
    return path?.find(
      (node): node is Folder => node.type === 'folder' && Boolean(node.root),
    );
  }, [tree, pathname]);

  const current = sections.find(
    (section) =>
      pathname === section.url || pathname.startsWith(`${section.url}/`),
  );

  // Long sections keep the current page in view, however the reader got there.
  useEffect(() => {
    const column = nav.current?.closest('[data-scroll]');
    const active = nav.current?.querySelector('[aria-current="page"]');
    if (!column || !active) return;
    const offset =
      active.getBoundingClientRect().top - column.getBoundingClientRect().top;
    if (offset < 0 || offset > column.clientHeight * 0.8) {
      column.scrollTop += offset - column.clientHeight / 3;
    }
  }, [pathname]);

  return (
    <nav ref={nav} aria-label="Documentation" className="contents-nav">
      <details key={pathname} className="contents-sections">
        <summary>
          {current?.title ?? 'All sections'}
          <ChevronDown aria-hidden="true" />
        </summary>
        <ul>
          {sections
            .filter((section) => section !== current)
            .map((section) => (
              <li key={section.url}>
                <Link href={section.url}>{section.title}</Link>
              </li>
            ))}
        </ul>
      </details>
      {root && <Nodes nodes={withIndex(root)} pathname={pathname} />}
    </nav>
  );
}

/** A folder's own page, then what is in it. */
const withIndex = (folder: Folder): Node[] =>
  folder.index && !folder.children.includes(folder.index)
    ? [folder.index, ...folder.children]
    : folder.children;

function Nodes({ nodes, pathname }: { nodes: Node[]; pathname: string }) {
  return (
    <ul>
      {nodes.map((node, index) => {
        if (node.type === 'separator') {
          return (
            <li key={`separator-${index}`} className="contents-title">
              {node.name}
            </li>
          );
        }
        if (node.type === 'folder') {
          return (
            <Group
              key={node.$id ?? `folder-${index}`}
              folder={node}
              pathname={pathname}
            />
          );
        }
        return (
          <li key={node.url}>
            <Link
              href={node.url}
              external={node.external}
              aria-current={node.url === pathname ? 'page' : undefined}
            >
              {node.name}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Group({ folder, pathname }: { folder: Folder; pathname: string }) {
  const active = holds(folder, pathname);
  const [open, setOpen] = useState(active || Boolean(folder.defaultOpen));

  // Arriving on a page inside opens the group; leaving does not close it.
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setOpen(true);
  }

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        className={cn('contents-group', active && 'font-semibold')}
        onClick={() => setOpen(!open)}
      >
        {folder.name}
        <ChevronDown aria-hidden="true" />
      </button>
      {open && <Nodes nodes={withIndex(folder)} pathname={pathname} />}
    </li>
  );
}
