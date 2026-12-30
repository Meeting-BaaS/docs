/**
 * The same print without WebGL: one picture, not moving, dots drawn one by one.
 * The angles and dot sizes match the shader in halftone.ts.
 */
export function printFlat(
  context: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  [x, y, width, height]: readonly [number, number, number, number],
  cell: number,
  colors: { key: string; second: string },
  flip = false,
) {
  const pixels = picture
    .getContext('2d')
    ?.getImageData(0, 0, picture.width, picture.height);
  if (!pixels) return;
  const reach = Math.hypot(width, height) / 2;
  const middle = [x + width / 2, y + height / 2] as const;

  for (const [channel, angle, color, shift] of [
    [1, 1.309, colors.second, [cell * 0.62, cell * 0.5]],
    [0, 0.262, colors.key, [0, 0]],
  ] as const) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    context.fillStyle = color;
    context.beginPath();
    for (let v = -reach; v < reach; v += cell) {
      for (let u = -reach; u < reach; u += cell) {
        const dotX = middle[0] + cos * u - sin * v;
        const dotY = middle[1] + sin * u + cos * v;
        const across = (dotX - x) / width;
        const down = (dotY - y) / height;
        if (across < 0 || across >= 1 || down < 0 || down >= 1) continue;
        const column = Math.floor(
          (flip ? 1 - across : across) * (pixels.width - 1),
        );
        const row = Math.floor(down * pixels.height);
        const tone =
          (pixels.data[(row * pixels.width + column) * 4 + channel] ?? 0) / 255;
        const radius = cell * 0.735 * Math.sqrt(tone);
        if (radius < 0.4) continue;
        const [left, top] = [dotX + shift[0], dotY + shift[1]];
        context.moveTo(left + radius, top);
        context.arc(left, top, radius, 0, Math.PI * 2);
      }
    }
    context.fill();
  }
}
