import {
  BotIcon,
  HardDriveIcon,
  Server,
  ServerCog,
  Settings,
  WebhookIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

export interface Area {
  href: string;
  title: string;
  body: string;
  icon: ReactNode;
}

export const FEATURED: Area = {
  href: '/api-v2',
  title: 'Meeting BaaS API v2',
  body: 'The current API. Send a bot, get the recording, transcript and participant timeline back on one webhook.',
  icon: <WebhookIcon />,
};

export const AREAS: Area[] = [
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

export const START_HERE = [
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
