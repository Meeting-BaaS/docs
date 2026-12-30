import type { ReactNode } from 'react';
import { source } from '@/lib/source';

/** Sections that keep their pages but no longer earn a top-level tab. */
const HIDDEN = new Set(['transcript-seeker']);

export interface Section {
  slug: string;
  url: string;
  title: string;
  icon?: ReactNode;
}

const SECTION_LABELS: Record<string, string> = {
  api: 'API v1 (legacy)',
  'api-v2': 'API v2',
  'typescript-sdk': 'TypeScript SDK',
  'mcp-servers': 'MCP Servers',
  'speaking-bots': 'Speaking Bots',
  'transcript-seeker': 'Transcript Seeker',
  'self-hosting': 'Self Hosting',
  'bring-your-own-storage': 'Bring Your Own Storage',
};

/** What a top-level content folder is called. */
export function sectionTitle(slug: string): string {
  return SECTION_LABELS[slug] ?? slug.replaceAll('-', ' ');
}

/** Every listed section, in the order content/docs/meta.json gives them. */
export function getSections(): Section[] {
  const sections: Section[] = [];
  for (const node of source.pageTree.children) {
    if (node.type !== 'folder') continue;
    const slug = source.getNodeMeta(node)?.path.split('/')[0];
    if (!slug || HIDDEN.has(slug)) continue;
    sections.push({
      slug,
      url: `/${slug}`,
      title: sectionTitle(slug),
      icon: node.icon,
    });
  }
  return sections;
}
