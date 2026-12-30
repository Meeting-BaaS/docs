import { Card, Cards } from '@/components/article/cards';
import { Callout } from '@/components/article/callout';
import { DocsPage } from '@/components/article/docs-page';
import { File, Files, Folder } from '@/components/article/files';
import { Fold, Folds } from '@/components/article/folds';
import { Step, Steps } from '@/components/article/steps';
import { Tab, Tabs } from '@/components/article/tabs';
import type { PictureName } from '@/components/print/pictures';
import { owner, repo } from '@/lib/github';
import { createMetadata } from '@/lib/metadata';
import { metadataImage } from '@/lib/metadata-image';
import { sectionTitle } from '@/lib/sections';
import { openapi, source } from '@/lib/source';
import { useMDXComponents } from '@/mdx-components';
import { Popup, PopupContent, PopupTrigger } from 'fumadocs-twoslash/ui';
import { createGenerator } from 'fumadocs-typescript';
import { AutoTypeTable } from 'fumadocs-typescript/ui';
import { ImageZoom } from 'fumadocs-ui/components/image-zoom';
import { TypeTable } from 'fumadocs-ui/components/type-table';
import type { MDXComponents } from 'mdx/types';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ComponentProps, FC, ReactElement } from 'react';
import type { Page } from '@/lib/source';

const generator = createGenerator();

/** Printed on the first page of each section. */
const COVERS: Record<string, PictureName> = {
  'api-v2': 'call',
  'typescript-sdk': 'word:TS',
  'mcp-servers': 'word:MCP',
  'speaking-bots': 'voices',
  'self-hosting': 'payload',
  'bring-your-own-storage': 'word:S3',
  api: 'word:v1',
};

const parentUrl = (url: string): string => url.slice(0, url.lastIndexOf('/'));

// Replacement for removed DocsCategory component.
// A folder index page (`<dir>/index.mdx`) resolves to the folder URL itself, so
// its category is the pages directly under it. Any other page lists its
// siblings. Treating both the same way made index pages list the folder's
// *siblings* (e.g. unrelated top-level sections on /bring-your-own-storage).
function CategoryCards({ page, from }: { page: Page; from: typeof source }) {
  const isIndex = page.path === 'index.mdx' || page.path.endsWith('/index.mdx');
  const dir = isIndex ? page.url : parentUrl(page.url);

  const pages = from
    .getPages()
    .filter((p) => p.url !== page.url && parentUrl(p.url) === dir);

  if (pages.length === 0) return null;

  return (
    <Cards>
      {pages.map((p) => (
        <Card
          key={p.url}
          href={p.url}
          title={p.data.title}
          description={p.data.description}
        />
      ))}
    </Cards>
  );
}

export const revalidate = false;

// Every docs page is known at build time (generateStaticParams below), so a slug
// that was not generated is a 404, not a page to render on demand. Without this,
// unknown paths (including folders that have no index page) invoke the docs
// lambda on Vercel, which fails and surfaces as a 500 instead of a 404.
export const dynamicParams = false;

export default async function Page(props: {
  params: Promise<{ slug: string[] }>;
}): Promise<ReactElement> {
  const params = await props.params;
  const page = source.getPage(params.slug);

  if (!page) notFound();

  const path = `content/docs/${page.path}`;
  const { body: Mdx, toc, lastModified } = await (page.data as any).load();

  // Use useMDXComponents and merge with page-specific components
  const mdxComponents = useMDXComponents({
    ...((await import('lucide-react')) as unknown as MDXComponents),
    Popup,
    PopupContent,
    PopupTrigger,
    Tabs,
    Tab,
    TypeTable,
    AutoTypeTable: (props: any) => (
      <AutoTypeTable generator={generator} {...props} />
    ),
    Accordion: Fold,
    Accordions: Folds,
    Step,
    Steps,
    File,
    Folder,
    Files,
    blockquote: Callout as unknown as FC<ComponentProps<'blockquote'>>,
    Note: Callout, // Alias for Note component used in generated API reference
    APIPage: openapi.APIPage,
    DocsCategory: ({ slugs = params.slug }: { slugs?: string[] }) => {
      const resolved = source.getPage(slugs);
      if (!resolved) return null;
      return <CategoryCards page={resolved} from={source} />;
    },
    ImageZoom,
    ...(await import('@/content/docs/api/community-and-support.client')),
  });

  const section = params.slug?.[0] ?? '';
  const cover = page.slugs.length === 1 ? COVERS[section] : undefined;
  // Set on pages generated from the OpenAPI spec. They bring their own headings.
  const isEndpoint = Boolean(
    (page.data as { _openapi?: { method?: string } })._openapi?.method,
  );

  return (
    <DocsPage
      // The first page of a section is named after the section, not "Introduction".
      title={cover ? sectionTitle(section) : page.data.title}
      description={page.data.description}
      above={cover ? undefined : sectionTitle(section)}
      cover={cover}
      toc={toc}
      full={isEndpoint || page.data.full}
      url={page.url}
      editUrl={`https://github.com/${owner}/${repo}/blob/main/${path}`}
      updated={lastModified}
    >
      <Mdx components={mdxComponents} />
      {page.data.index ? <CategoryCards page={page} from={source} /> : null}
    </DocsPage>
  );
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);

  if (!page) notFound();

  const description =
    page.data.description ??
    'Deploy AI for video meetings through a single unified API.';

  return createMetadata(
    metadataImage.withImage(page.slugs, {
      title: page.data.title,
      description,
      openGraph: {
        url: `/${page.slugs.join('/')}`,
      },
    }),
  );
}

export function generateStaticParams() {
  return source.generateParams();
}
