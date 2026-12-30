import { sectionTitle } from '@/lib/sections';
import { source } from '@/lib/source';

export const dynamic = 'force-static';

export interface PageEntry {
  url: string;
  title: string;
  section: string;
  /** HTTP verb, for pages about one endpoint. */
  method?: string;
}

/** Every page by title, for the search box. */
export function GET() {
  const pages: PageEntry[] = source.getPages().map((page) => ({
    url: page.url,
    title: page.data.title,
    section: sectionTitle(page.slugs[0] ?? ''),
    method: (page.data as { _openapi?: { method?: string } })._openapi?.method,
  }));
  return Response.json(pages);
}
