/**
 * The sections a release note is written in (see the api-release-notes skill)
 * and how each is shown. Shared by the server-side parser and the UI, so it
 * must stay free of server-only imports.
 */
export type SectionKey =
  | 'breaking'
  | 'features'
  | 'improvements'
  | 'fixes'
  | 'deprecations'
  | 'other';

export type SectionMeta = {
  key: SectionKey;
  emoji: string;
  label: string;
};

export const SECTION_META: Record<SectionKey, SectionMeta> = {
  breaking: {
    key: 'breaking',
    emoji: '💥',
    label: 'Breaking',
  },
  features: {
    key: 'features',
    emoji: '✨',
    label: 'New',
  },
  improvements: {
    key: 'improvements',
    emoji: '⚡',
    label: 'Improved',
  },
  fixes: {
    key: 'fixes',
    emoji: '🐛',
    label: 'Fixed',
  },
  deprecations: {
    key: 'deprecations',
    emoji: '⚠️',
    label: 'Deprecated',
  },
  other: {
    key: 'other',
    emoji: '📝',
    label: 'Notes',
  },
};

/** Order sections are summarised in on the timeline. */
export const SECTION_ORDER: SectionKey[] = [
  'breaking',
  'features',
  'improvements',
  'fixes',
  'deprecations',
  'other',
];

/** Map a heading's text to a section, tolerating the usual variations. */
export function classifyHeading(text: string): SectionKey {
  const t = text.toLowerCase();
  if (/breaking/.test(t)) return 'breaking';
  if (/deprecat/.test(t)) return 'deprecations';
  if (/\b(new|feature|added|addition)/.test(t)) return 'features';
  if (/\b(improv|enhanc|chang|perform|updat)/.test(t)) return 'improvements';
  if (/\b(fix|bug)/.test(t)) return 'fixes';
  return 'other';
}
