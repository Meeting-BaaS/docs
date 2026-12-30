/**
 * What the press can print. A picture is a 3:2 canvas where red is the key ink
 * and green the second ink; where nothing is drawn, nothing is printed.
 */
export type PictureName =
  | 'bass'
  | 'call'
  | 'voices'
  | 'payload'
  | `word:${string}`;

/** Bass's photo needs its light and shade swapped to read on a dark page. */
export type Ground = 'light' | 'dark';

const WIDTH = 1200;
const HEIGHT = 800;
const KEY = 'rgb(255,0,0)';
const SECOND = 'rgb(0,255,0)';
const BASS_SOURCE = '/images/bass.webp';

type Context = CanvasRenderingContext2D;

function sheet(width = WIDTH, height = HEIGHT): [HTMLCanvasElement, Context] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas is unavailable');
  return [canvas, context];
}

/**
 * The page's display face at a given size, loaded. Only the first family is
 * asked for: loading fails outright if any family in the list is missing, and
 * the fallback is a local font that not every computer has.
 */
async function displayFont(text: string): Promise<(size: number) => string> {
  const list = getComputedStyle(document.documentElement).getPropertyValue(
    '--font-young-serif',
  );
  const family = list.split(',')[0]?.trim() || 'Georgia';
  await document.fonts.load(`400 100px ${family}`, text).catch(() => undefined);
  return (size) => `400 ${size}px ${family}, Georgia, serif`;
}

const step = (low: number, high: number, value: number) => {
  const x = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return x * x * (3 - 2 * x);
};

/** Separates the photo of Bass into the two inks. */
async function bass(ground: Ground): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = BASS_SOURCE;
  await image.decode();
  const [canvas, context] = sheet(750, 500);
  context.drawImage(image, 0, 0, 750, 500);
  const pixels = context.getImageData(0, 0, 750, 500);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const light =
      ((data[i] ?? 0) * 0.3 +
        (data[i + 1] ?? 0) * 0.59 +
        (data[i + 2] ?? 0) * 0.11) /
      255;
    const body = step(0.25, 0.7, (data[i + 3] ?? 0) / 255);
    const tone = ground === 'light' ? light : 1 - light;
    const middle = Math.max(0, 1 - Math.abs(tone - 0.46) * 1.75) ** 1.1;
    data[i] = 255 * body * step(0.04, 0.98, 1 - tone * 1.02);
    data[i + 1] = 255 * body * (0.17 + 0.62 * middle);
    data[i + 2] = 0;
    data[i + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

function person(
  context: Context,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y - size * 0.32, size * 0.26, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.ellipse(x, y + size * 0.62, size * 0.56, size * 0.56, 0, Math.PI, 0);
  context.fill();
}

/** Four seats. Three people, and Bass where the fourth would be. */
async function call(ground: Ground): Promise<HTMLCanvasElement> {
  const [canvas, context] = sheet();
  const fish = await picture('bass', ground);
  const width = 570;
  const height = 380;
  const seats: Array<[number, number]> = [
    [20, 14],
    [610, 14],
    [20, 408],
    [610, 408],
  ];
  seats.forEach(([x, y], index) => {
    const last = index === 3;
    context.save();
    context.beginPath();
    context.roundRect(x, y, width, height, 34);
    context.clip();
    // A light tint, so each seat reads as a tile without competing with its guest.
    if (last) {
      context.drawImage(fish, x + 5, y + 4, 560, 373);
    } else {
      context.fillStyle = 'rgb(0,64,0)';
      context.fillRect(x, y, width, height);
      person(context, x + width / 2, y + 190, 260, index === 1 ? SECOND : KEY);
    }
    context.restore();
  });
  return canvas;
}

/** Two voices taking turns, one row each. */
function voices(): HTMLCanvasElement {
  const [canvas, context] = sheet();
  const turns = [
    { row: 0, from: 0, to: 0.2 },
    { row: 1, from: 0.23, to: 0.49 },
    { row: 0, from: 0.52, to: 0.7 },
    { row: 1, from: 0.73, to: 1 },
  ];
  const bars = 40;
  for (let bar = 0; bar < bars; bar++) {
    const at = (bar + 0.5) / bars;
    for (const row of [0, 1]) {
      const turn = turns.find(
        (item) => item.row === row && at >= item.from && at <= item.to,
      );
      const inside = turn ? (at - turn.from) / (turn.to - turn.from) : 0;
      const loud = turn
        ? Math.sin(inside * Math.PI) ** 0.5 *
          (0.45 + 0.55 * Math.abs(Math.sin(bar * 2.3) * Math.cos(bar * 0.7)))
        : 0.05;
      const height = Math.max(20, loud * 350);
      context.fillStyle = row ? SECOND : KEY;
      context.beginPath();
      context.roundRect(
        14 + (bar * (WIDTH - 28)) / bars,
        (row ? 600 : 200) - height / 2,
        19,
        height,
        9,
      );
      context.fill();
    }
  }
  return canvas;
}

/** What your server gets: braces around a video, some sound and some text. */
async function payload(): Promise<HTMLCanvasElement> {
  const [canvas, context] = sheet();
  context.font = (await displayFont('{}'))(860);
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.fillStyle = KEY;
  context.fillText('{', 170, 655);
  context.fillText('}', 1030, 655);

  context.fillStyle = SECOND;
  context.beginPath();
  context.roundRect(375, 90, 450, 262, 26);
  context.fill();
  context.fillStyle = 'rgb(0,0,0)';
  context.beginPath();
  context.moveTo(560, 160);
  context.lineTo(672, 221);
  context.lineTo(560, 282);
  context.fill();
  context.fillStyle = KEY;
  for (let bar = 0; bar < 19; bar++) {
    const height =
      24 + Math.abs(Math.sin(bar * 1.3) * Math.cos(bar * 0.45)) * 96;
    context.fillRect(375 + bar * 24.3, 462 - height / 2, 13, height);
  }
  context.fillStyle = SECOND;
  for (const [index, width] of [450, 380, 420, 240].entries()) {
    context.fillRect(375, 570 + index * 42, width, 19);
  }
  return canvas;
}

/** Any short word or sign, as large as it fits, with a second-ink shadow. */
async function word(text: string): Promise<HTMLCanvasElement> {
  const [canvas, context] = sheet();
  const font = await displayFont(text);
  context.font = font(100);
  const measured = context.measureText(text);
  const tall =
    measured.actualBoundingBoxAscent + measured.actualBoundingBoxDescent;
  const wide = measured.actualBoundingBoxLeft + measured.actualBoundingBoxRight;
  const scale = Math.min((WIDTH - 110) / wide, (HEIGHT - 90) / tall);
  context.font = font(100 * scale);
  const x = (WIDTH - wide * scale) / 2 + measured.actualBoundingBoxLeft * scale;
  const y =
    (HEIGHT - tall * scale) / 2 + measured.actualBoundingBoxAscent * scale;
  context.fillStyle = SECOND;
  context.fillText(text, x + 24, y + 22);
  context.fillStyle = KEY;
  context.fillText(text, x - 8, y - 8);
  return canvas;
}

const made = new Map<string, Promise<HTMLCanvasElement>>();

export function picture(
  name: PictureName,
  ground: Ground,
): Promise<HTMLCanvasElement> {
  const id = `${name}/${name === 'bass' || name === 'call' ? ground : ''}`;
  const existing = made.get(id);
  if (existing) return existing;
  const drawing = (async () => {
    if (name === 'bass') return bass(ground);
    if (name === 'call') return call(ground);
    if (name === 'voices') return voices();
    if (name === 'payload') return payload();
    return word(name.slice('word:'.length));
  })();
  made.set(id, drawing);
  drawing.catch(() => made.delete(id));
  return drawing;
}
