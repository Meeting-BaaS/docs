import {
  ArrowRight,
  BotIcon,
  HardDriveIcon,
  Server,
  ServerCog,
  Settings,
  WebhookIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card } from '@/components/article/cards';
import { Print } from '@/components/print/print';
import { LatestReleaseRow } from '@/components/releases/latest-release-row';

interface Area {
  href: string;
  title: string;
  body: string;
  icon: ReactNode;
}

const FEATURED: Area = {
  href: '/api-v2',
  title: 'Meeting BaaS API v2',
  body: 'The current API. Send a bot, get the recording, transcript and participant timeline back on one webhook.',
  icon: <WebhookIcon />,
};

const AREAS: Area[] = [
  {
    href: '/typescript-sdk',
    title: 'TypeScript SDK',
    body: 'A typed client, generated from the same spec the API serves.',
    icon: <Settings />,
  },
  {
    href: '/mcp-servers',
    title: 'MCP Servers',
    body: 'Give Claude, Cursor and other AI tools access to meeting data.',
    icon: <ServerCog />,
  },
  {
    href: '/speaking-bots',
    title: 'Speaking Bots',
    body: 'AI agents that talk back, powered by Pipecat.',
    icon: <BotIcon />,
  },
  {
    href: '/self-hosting',
    title: 'Self Hosting',
    body: 'Run v2 on your own infrastructure.',
    icon: <Server />,
  },
  {
    href: '/bring-your-own-storage',
    title: 'Bring Your Own Storage',
    body: 'Point recordings at a bucket you control.',
    icon: <HardDriveIcon />,
  },
  {
    href: '/api',
    title: 'Meeting BaaS API v1 (legacy)',
    body: 'Reference and guides for the previous API. Still supported.',
    icon: <WebhookIcon />,
  },
];

const START_HERE = [
  {
    n: '01',
    href: '/api-v2/getting-started/getting-the-data',
    title: 'Send your first bot',
    body: 'One POST with a meeting URL and a webhook.',
  },
  {
    n: '02',
    href: '/api-v2/webhooks',
    title: 'Receive the data',
    body: 'Recording, transcript and participant timeline.',
  },
  {
    n: '03',
    href: '/api-v2/reference',
    title: 'Read the reference',
    body: 'Every endpoint, parameter and error code.',
  },
];

export default function DocsHome() {
  return (
    <main className="page-container pb-16">
      <section className="home-hero">
        <div>
          <p className="meta mb-3">Documentation</p>
          <h1>Everything you need to put a bot in a meeting</h1>
          <p className="text-muted-foreground mt-4 text-lg">
            One API across Zoom, Google Meet and Microsoft Teams.
          </p>
          <p className="text-muted-foreground mt-4 text-[15px]">
            Press <kbd>⌘K</kbd> to search, or ask the AI anything about these
            docs.
          </p>
        </div>
        <div aria-hidden="true" className="home-print">
          <Print picture="bass" />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {START_HERE.map((step) => (
          <Card
            key={step.n}
            href={step.href}
            title={
              <>
                <span className="text-(--primary-text)">{step.n}</span>
                {step.title}
              </>
            }
            description={step.body}
          />
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {/* v2 is what we want people to read. It takes the full first row. It
            also holds links to releases, so its title is the link, stretched
            over the card. */}
        <div data-featured="" className="card sm:col-span-2 lg:col-span-3">
          <span className="meta text-(--primary-text)">Start here</span>
          <span className="card-title">
            {FEATURED.icon}
            <Link
              href={FEATURED.href}
              className="card-link after:absolute after:inset-0"
            >
              {FEATURED.title}
            </Link>
            <ArrowRight aria-hidden="true" className="card-arrow" />
          </span>
          <span className="card-text">{FEATURED.body}</span>
          <LatestReleaseRow className="mt-3" />
        </div>
        {AREAS.map((area) => (
          <Card
            key={area.href}
            href={area.href}
            icon={area.icon}
            title={area.title}
            description={area.body}
          />
        ))}
      </div>
    </main>
  );
}
