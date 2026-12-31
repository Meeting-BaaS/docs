import Link from 'fumadocs-core/link';
import type { Folder, Item, Node, Root } from 'fumadocs-core/page-tree';

interface SectionMapProps {
  tree: Root;
  /** Address of the section to lay out. */
  section: string;
  /** Leave out what is inside groups within groups, such as every endpoint. */
  brief?: boolean;
}

interface Column {
  name: Node['name'];
  pages: Item[];
}

const firstPage = (node: Node): string | undefined => {
  if (node.type === 'page') return node.url;
  if (node.type !== 'folder') return undefined;
  if (node.index) return node.index.url;
  for (const child of node.children) {
    const url = firstPage(child);
    if (url) return url;
  }
  return undefined;
};

const pagesOf = (folder: Folder): Item[] => {
  const pages = folder.children.filter((node) => node.type === 'page');
  return folder.index && !pages.some((page) => page.url === folder.index?.url)
    ? [folder.index, ...pages]
    : pages;
};

function columnsOf(root: Folder, brief: boolean): Column[] {
  const columns: Column[] = [];
  const add = (name: Node['name'], pages: Item[]) => {
    if (pages.length > 0) columns.push({ name, pages });
  };
  const walk = (folder: Folder, depth: number) => {
    add(folder.name, pagesOf(folder));
    for (const child of folder.children) {
      if (child.type !== 'folder') continue;
      if (!brief || depth < 1) walk(child, depth + 1);
      else {
        const url = firstPage(child);
        if (url)
          columns
            .at(-1)
            ?.pages.push({ type: 'page', name: child.name, url } as Item);
      }
    }
  };
  walk({ ...root, name: 'Guides' }, 0);
  return columns;
}

/** Every page of a section at once, in columns. */
export function SectionMap({ tree, section, brief = false }: SectionMapProps) {
  const root = tree.children.find(
    (node): node is Folder =>
      node.type === 'folder' &&
      (firstPage(node) === section ||
        Boolean(firstPage(node)?.startsWith(`${section}/`))),
  );
  if (!root) return null;
  return (
    <div className="section-map">
      {columnsOf(root, brief).map((column, index) => (
        <div key={index}>
          <p>{column.name}</p>
          <ul>
            {column.pages.map((page) => (
              <li key={page.url}>
                <Link href={page.url} external={page.external}>
                  {page.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
