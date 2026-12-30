import { highlight } from 'fumadocs-core/highlight';
import { CodeFigure } from '@/components/article/code-figure';
import { Card, Cards } from '@/components/article/cards';
import { Print } from '@/components/print/print';
import { LatestReleaseRow } from '@/components/releases/latest-release-row';
import { RowList } from '@/components/shell/row-list';
import { SearchButton } from '@/components/shell/search-button';

const AREAS = [
  {
    href: '/api-v2',
    title: 'API v2',
    text: 'The current API. Send a bot, get the recording, transcript and participant timeline back on one webhook.',
  },
  {
    href: '/typescript-sdk',
    title: 'TypeScript SDK',
    text: 'A typed client, generated from the same spec the API serves.',
  },
  {
    href: '/mcp-servers',
    title: 'MCP servers',
    text: 'Give Claude, Cursor and other AI tools access to meeting data.',
  },
  {
    href: '/speaking-bots',
    title: 'Speaking bots',
    text: 'AI agents that talk back, powered by Pipecat.',
  },
  {
    href: '/self-hosting',
    title: 'Self-hosting',
    text: 'Run v2 on your own infrastructure.',
  },
  {
    href: '/bring-your-own-storage',
    title: 'Your own storage',
    text: 'Point recordings at a bucket you control.',
  },
  {
    href: '/api',
    title: 'API v1 (legacy)',
    text: 'Reference and guides for the previous API. Still supported.',
  },
];

const FIRST_BOT = `curl -X POST "https://api.meetingbaas.com/v2/bots" \\
  -H "Content-Type: application/json" \\
  -H "x-meeting-baas-api-key: YOUR-API-KEY" \\
  -d '{
    "meeting_url": "https://meet.google.com/abc-defg-hij",
    "bot_name": "AI Notetaker",
    "recording_mode": "speaker_view",
    "transcription_enabled": true,
    "transcription_config": { "provider": "gladia" }
  }'`;

export default async function HomePage() {
  const firstBot = await highlight(FIRST_BOT, {
    lang: 'bash',
    themes: { light: 'vesper', dark: 'vesper' },
    components: {
      pre: (props) => <CodeFigure {...props} title="Send a bot" />,
    },
  });

  return (
    <main>
      <section className="page-container home-hero">
        <div>
          <h1>Put a bot in a meeting</h1>
          <p className="mt-7 max-w-[28em] text-xl leading-relaxed md:text-[1.4rem]">
            One API across Zoom, Google Meet and Microsoft Teams. Guides, every
            endpoint, and an AI that has read all of it.
          </p>
          <SearchButton />
        </div>
        <div aria-hidden="true" className="home-print">
          <Print picture="bass" />
        </div>
      </section>

      <section className="tone-teal">
        <div className="page-container home-start">
          <div>
            <h2>Your first bot is one request</h2>
            <Cards>
              <Card
                href="/api-v2/getting-started/sending-a-bot"
                title="Send it"
                description="One POST with a meeting URL and a webhook."
              />
              <Card
                href="/api-v2/webhooks"
                title="Receive the data"
                description="Recording, transcript and participant timeline."
              />
              <Card
                href="/api-v2/reference"
                title="Read the reference"
                description="Every endpoint, parameter and error code."
              />
            </Cards>
          </div>
          {firstBot}
        </div>
      </section>

      <section className="page-container py-[clamp(56px,7vw,112px)]">
        <h2 className="mb-9 text-[clamp(2.3rem,4.4vw,4.4rem)] leading-[0.94]">
          What are you building with?
        </h2>
        <RowList rows={AREAS} />
        <LatestReleaseRow />
      </section>
    </main>
  );
}
