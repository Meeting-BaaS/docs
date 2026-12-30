import { source } from '@/lib/source';

/** Sections that keep their pages but are not listed anywhere. */
const HIDDEN = new Set(['transcript-seeker']);

export interface Section {
  slug: string;
  url: string;
  title: string;
}

const SHORT_TITLES: Record<string, string> = {
  api: 'API v1 (legacy)',
  'api-v2': 'API v2',
  'typescript-sdk': 'TypeScript SDK',
  'mcp-servers': 'MCP servers',
  'speaking-bots': 'Speaking bots',
  'transcript-seeker': 'Transcript Seeker',
  'self-hosting': 'Self-hosting',
  'bring-your-own-storage': 'Your own storage',
};

/** What a top-level content folder is called. */
export function sectionTitle(slug: string): string {
  return SHORT_TITLES[slug] ?? slug.replaceAll('-', ' ');
}

/** Every listed section, in the order content/docs/meta.json gives them. */
export function getSections(): Section[] {
  const sections: Section[] = [];
  for (const node of source.pageTree.children) {
    if (node.type !== 'folder') continue;
    const slug = source.getNodeMeta(node)?.path.split('/')[0];
    if (!slug || HIDDEN.has(slug)) continue;
    sections.push({ slug, url: `/${slug}`, title: sectionTitle(slug) });
  }
  return sections;
}
