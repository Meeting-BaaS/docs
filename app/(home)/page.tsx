import {
  ArrowRight,
  BotIcon,
  HardDriveIcon,
  Server,
  ServerCog,
  Settings,
  WebhookIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { highlight } from 'fumadocs-core/highlight';
import Link from 'next/link';
import { CodeFigure } from '@/components/article/code-figure';
import { Print } from '@/components/print/print';
import { LatestReleaseRow } from '@/components/releases/latest-release-row';
import { SideSearch } from '@/components/shell/side-search';
import { codeThemes } from '@/lib/code-theme';

interface Area {
  href: string;
  title: string;
  body: string;
  icon: ReactNode;
}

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
    href: '/api-v2/getting-started/sending-a-bot',
    title: 'Send your first bot',
    body: 'One POST with a meeting URL and a webhook.',
  },
  {
    href: '/api-v2/webhooks',
    title: 'Receive the data',
    body: 'Recording, transcript and participant timeline.',
  },
  {
    href: '/api-v2/reference',
    title: 'Read the reference',
    body: 'Every endpoint, parameter and error code.',
  },
];

const REQUEST = `curl -X POST "https://api.meetingbaas.com/v2/bots" \\
  -H "Content-Type: application/json" \\
  -H "x-meeting-baas-api-key: YOUR-API-KEY" \\
  -d '{
    "meeting_url": "https://meet.google.com/abc-defg-hij",
    "bot_name": "AI Notetaker"
  }'`;

export default async function DocsHome() {
  const request = await highlight(REQUEST, {
    lang: 'bash',
    themes: codeThemes,
    components: {
      pre: (props) => <CodeFigure {...props} title="Send a bot" />,
    },
  });
  return (
    <main className="start">
      <section className="start-hero">
        <div className="start-words">
          <h1>Everything you need to put a bot in a meeting</h1>
          <p className="docs-lead">
            One API across Zoom, Google Meet and Microsoft Teams.
          </p>
          <SideSearch />
        </div>
        <div aria-hidden="true" className="start-print">
          <Print picture="bass" />
        </div>
      </section>

      <ol className="start-steps">
        {START_HERE.map((step) => (
          <li key={step.href}>
            <Link href={step.href}>
              <strong>
                {step.title}
                <ArrowRight aria-hidden="true" />
              </strong>
              <span>{step.body}</span>
            </Link>
          </li>
        ))}
      </ol>

      <section className="start-api tone-ink">
        <div>
          <h2>
            <Link href="/api-v2">Meeting BaaS API v2</Link>
          </h2>
          <p>
            The current API. Send a bot, get the recording, transcript and
            participant timeline back on one webhook.
          </p>
          <Link href="/api-v2" className="start-open">
            Start here
          </Link>
          <LatestReleaseRow className="start-release" />
        </div>
        <div className="start-code">{request}</div>
      </section>

      <ul className="start-areas">
        {AREAS.map((area) => (
          <li key={area.href}>
            <Link href={area.href}>
              {area.icon}
              <strong>{area.title}</strong>
              <span>{area.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
