import type { Element, Root, RootContent } from 'hast';

type Item = RootContent & {
  name?: string | null;
  children?: Item[];
};

const CODE_TABS = new Set(['CodeBlockTabs', 'Tabs']);

const isHeading = (node: Item, ...levels: string[]) =>
  node.type === 'element' && levels.includes(node.tagName);

const holdsCode = (node: Item): boolean =>
  (node.type === 'element' && node.tagName === 'pre') ||
  Boolean(node.children?.some(holdsCode));

/** A code sample on its own, or several of them behind tabs. */
const isCode = (node: Item) =>
  (node.type === 'element' && node.tagName === 'pre') ||
  (CODE_TABS.has(node.name ?? '') && holdsCode(node));

const isBlank = (node: Item) =>
  node.type === 'text' && node.value.trim() === '';

const box = (tagName: string, className: string): Element => ({
  type: 'element',
  tagName,
  properties: { className: [className] },
  children: [],
});

/**
 * Groups a page so a layout can place its pieces: a chapter per h2, and in it
 * parts, each a run of text followed by the code that goes with it. The order of
 * the content does not change. Generated endpoint pages are left as they are.
 */
export function rehypeChapters() {
  return (tree: Root) => {
    // The highlighter leaves each sample inside a root of its own.
    const items = (tree.children as Item[]).flatMap((node) =>
      node.type === ('root' as string) ? (node.children ?? []) : [node],
    );
    if (items.some((node) => node.name === 'APIPage')) return;

    const kept: Item[] = [];
    let chapter: Element | undefined;
    let part: Element | undefined;
    let code: Element | undefined;

    const openChapter = () => {
      chapter = box('section', 'chapter');
      kept.push(chapter as Item);
      part = undefined;
      code = undefined;
      return chapter;
    };
    const openPart = () => {
      const into = chapter ?? openChapter();
      part = box('div', 'part');
      into.children.push(part);
      code = undefined;
      return part;
    };

    for (const node of items) {
      if (node.type === ('mdxjsEsm' as string)) {
        kept.push(node);
      } else if (isBlank(node)) {
        continue;
      } else if (isHeading(node, 'h1', 'h2')) {
        openChapter().children.push(node as Element);
      } else if (isCode(node)) {
        const into = part ?? openPart();
        if (!code) {
          code = box('div', 'part-code');
          into.children.push(code);
        }
        code.children.push(node as Element);
      } else {
        const into = !part || code || isHeading(node, 'h3') ? openPart() : part;
        into.children.push(node as Element);
      }
    }
    tree.children = kept;
  };
}
