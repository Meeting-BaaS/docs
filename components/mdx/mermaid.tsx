'use client';

import { useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import mermaid from 'mermaid';
import { Maximize2, X } from 'lucide-react';
import { Callout } from '@/components/article/callout';

/** Boxes in the page's second surface, lines in ink, teal for what matters. */
function diagramColors(dark: boolean) {
  const ink = dark ? '#f4f9f8' : '#1a2120';
  const box = dark ? '#2a3534' : '#e0eeeb';
  const group = dark ? '#222b2a' : '#e9f3f1';
  const line = dark ? '#a9bab8' : '#4a5e5b';
  return {
    primaryColor: '#00dacc',
    primaryTextColor: '#1a2120',
    primaryBorderColor: '#00dacc',
    lineColor: line,
    secondaryColor: box,
    secondaryTextColor: ink,
    secondaryBorderColor: line,
    tertiaryColor: box,
    tertiaryTextColor: ink,
    tertiaryBorderColor: line,
    background: dark ? '#1a2120' : '#f4f9f8',
    mainBkg: box,
    nodeBorder: line,
    clusterBkg: group,
    clusterBorder: line,
    titleColor: ink,
    edgeLabelBackground: group,
    nodeTextColor: ink,
    textColor: ink,
    actorBkg: box,
    actorBorder: line,
    actorTextColor: ink,
    signalColor: line,
    signalTextColor: ink,
    labelBoxBkgColor: box,
    labelTextColor: ink,
    noteBkgColor: '#00dacc',
    noteTextColor: '#1a2120',
    noteBorderColor: '#00dacc',
  };
}

interface MermaidProps {
  chart: string;
  className?: string;
}

export function Mermaid({ chart, className }: MermaidProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const isDark = resolvedTheme === 'dark';

    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      fontFamily: 'inherit',
      themeVariables: diagramColors(isDark),
      flowchart: {
        rankSpacing: 60,
        nodeSpacing: 40,
        curve: 'basis',
        padding: 15,
        htmlLabels: true,
        useMaxWidth: true,
      },
    });

    const renderChart = async () => {
      if (!containerRef.current) return;

      try {
        const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;
        const { svg } = await mermaid.render(id, chart);
        setSvg(svg);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to render diagram',
        );
        console.error('Mermaid render error:', err);
      }
    };

    renderChart();
  }, [chart, resolvedTheme]);

  // Handle escape key to close fullscreen
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isFullscreen]);

  // Prevent body scroll when fullscreen
  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullscreen]);

  if (error) {
    return (
      <Callout type="error" title="This diagram could not be drawn">
        <pre className="overflow-auto text-sm">{error}</pre>
      </Callout>
    );
  }

  const diagramContent = (
    <div
      className="[&_.node_rect]:rx-2 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );

  if (isFullscreen) {
    return (
      <div className="bg-background fixed inset-0 z-50 flex items-center justify-center">
        <button
          onClick={() => setIsFullscreen(false)}
          className="bg-fd-muted hover:bg-fd-accent absolute top-4 right-4 z-10 rounded-full p-2 transition-colors"
          aria-label="Close fullscreen"
        >
          <X className="h-6 w-6" />
        </button>
        <div
          ref={containerRef}
          className="flex h-full w-full items-center justify-center overflow-auto p-8 [&_svg]:h-auto [&_svg]:max-h-[90vh] [&_svg]:w-[90vw]"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
    );
  }

  return (
    <div className={`group relative my-6 ${className || ''}`}>
      <button
        onClick={() => setIsFullscreen(true)}
        className="bg-fd-muted/80 hover:bg-fd-accent absolute top-2 right-2 z-10 rounded-md p-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        aria-label="View fullscreen"
      >
        <Maximize2 className="h-4 w-4" />
      </button>
      <div ref={containerRef} className="overflow-x-auto">
        {diagramContent}
      </div>
    </div>
  );
}
