import { createCompiler } from '@fumadocs/mdx-remote';
import { Callout } from '@/components/article/callout';
import { CodeFigure } from '@/components/article/code-figure';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { TableOfContents } from 'fumadocs-core/toc';
import type { MDXComponents } from 'mdx/types';
import {
  Children,
  isValidElement,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';
import { classifyHeading, SECTION_META } from '@/lib/release-sections';
import { codeThemes } from '@/lib/code-theme';

/**
 * Release notes are plain GitHub markdown, so they are compiled with
 * `format: 'md'`: no JSX, no `{expressions}`, no ESM — a stray `<` or `{` in a
 * note can never break the page. Raw HTML is dropped by the markdown parser.
 */
const compiler = createCompiler({
  preset: 'fumadocs',
  format: 'md',
  rehypeCodeOptions: {
    lazy: true,
    themes: codeThemes,
  },
});

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number')
        return String(child);
      if (isValidElement<{ children?: ReactNode }>(child))
        return textOf(child.props.children);
      return '';
    })
    .join('');
}

/** Section headings get their emoji marker; the anchor id from rehype is kept. */
function sectionHeading(level: 'h2' | 'h3') {
  const Default = defaultMdxComponents[level] ?? level;
  return function SectionHeading(props: ComponentProps<'h2'>) {
    const key = classifyHeading(textOf(props.children));
    if (key === 'other') return <Default {...props} />;
    return (
      <Default {...props}>
        <span className="inline-flex items-center gap-3 align-middle">
          <span
            aria-hidden="true"
            className={cn(
              'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-sm ring-1 ring-inset',
              SECTION_META[key].marker,
            )}
          >
            {SECTION_META[key].emoji}
          </span>
          <span>{props.children}</span>
        </span>
      </Default>
    );
  };
}

const components: MDXComponents = {
  ...defaultMdxComponents,
  pre: CodeFigure,
  h2: sectionHeading('h2'),
  h3: sectionHeading('h3'),
};

export async function renderReleaseNotes(
  markdown: string,
): Promise<{ content: ReactNode; toc: TableOfContents }> {
  if (!markdown.trim()) {
    return {
      content: (
        <p className="text-muted-foreground">
          No release notes were written for this version.
        </p>
      ),
      toc: [],
    };
  }
  try {
    const { body: Body, toc } = await compiler.compile({ source: markdown });
    return {
      content: <Body components={components} />,
      toc,
    };
  } catch (error) {
    // A mistyped fence language (```pyhton) makes the lazy Shiki loader reject
    // after the transformer has returned, so nothing downstream can recover it.
    // The notes matter more than their formatting: show the source instead of
    // failing the route.
    console.error('[releases] could not compile release notes', error);
    return {
      content: (
        <>
          <Callout type="warn" title="These notes could not be formatted">
            They are shown below exactly as they were written.
          </Callout>
          <pre className="whitespace-pre-wrap">
            <code>{markdown}</code>
          </pre>
        </>
      ),
      toc: [],
    };
  }
}
