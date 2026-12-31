import { highlight } from 'fumadocs-core/highlight';
import Link from 'next/link';
import { CodeFigure } from '@/components/article/code-figure';
import { LatestReleaseRow } from '@/components/releases/latest-release-row';
import { AREAS, START_HERE } from './home-data';
import { SideSearch } from './side-search';

const SAMPLES = [
  {
    title: 'You send',
    lang: 'bash',
    code: `curl -X POST "https://api.meetingbaas.com/v2/bots" \\
  -H "Content-Type: application/json" \\
  -H "x-meeting-baas-api-key: YOUR-API-KEY" \\
  -d '{
    "meeting_url": "https://meet.google.com/abc-defg-hij",
    "bot_name": "AI Notetaker"
  }'`,
  },
  {
    title: 'Your webhook receives',
    lang: 'json',
    code: `{
  "event": "bot.completed",
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "transcription": "https://s3.amazonaws.com/.../transcription.json",
    "mp4": "https://s3.amazonaws.com/.../video.mp4",
    "audio": "https://s3.amazonaws.com/.../audio.mp3",
    "duration_seconds": 3600
  }
}`,
  },
];

/** Workbench: what to do on the left, the two halves of the API on the right. */
export async function WorkbenchHome() {
  const samples = await Promise.all(
    SAMPLES.map(async ({ title, lang, code }) => ({
      title,
      body: await highlight(code, {
        lang,
        themes: { light: 'vesper', dark: 'vesper' },
        components: {
          pre: (props) => <CodeFigure {...props} title={title} />,
        },
      }),
    })),
  );
  return (
    <main className="only-workbench bench-home">
      <div className="bench-text">
        <SideSearch />
        <h1>Send a bot, get the meeting back</h1>
        <p className="docs-lead">
          One request puts a bot in a Zoom, Google Meet or Microsoft Teams call.
          One webhook brings back the recording and transcript.
        </p>
        <ol className="bench-steps">
          {START_HERE.map((step) => (
            <li key={step.href}>
              <Link href={step.href}>
                <strong>{step.title}</strong>
                <span>{step.body}</span>
              </Link>
            </li>
          ))}
        </ol>
        <h2>Everything else</h2>
        <ul className="bench-areas">
          {AREAS.map((area) => (
            <li key={area.href}>
              <Link href={area.href}>
                {area.icon}
                {area.title.replace('Meeting BaaS ', '')}
              </Link>
            </li>
          ))}
        </ul>
        <LatestReleaseRow className="mt-10" />
      </div>
      <div className="bench-code tone-ink">
        {samples.map(({ title, body }) => (
          <div key={title}>{body}</div>
        ))}
      </div>
    </main>
  );
}
