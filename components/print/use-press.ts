import { useTheme } from 'next-themes';
import { type RefObject, useEffect, useRef } from 'react';
import { Press, type PressOptions, type Scene, type Tone } from './press';

export function prefersStill(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** `page` follows the theme, `flood` is its opposite. */
export type ThemedTone = Tone | 'page' | 'flood';
export type ThemedScene = Omit<Scene, 'tone'> & { tone: ThemedTone };

function inTheme(scenes: ThemedScene[], dark: boolean): Scene[] {
  return scenes.map((scene) => ({
    ...scene,
    tone:
      scene.tone === 'page'
        ? dark
          ? 'ink'
          : 'paper'
        : scene.tone === 'flood'
          ? dark
            ? 'paper'
            : 'ink'
          : scene.tone,
  }));
}

/**
 * Prints on `canvas` for as long as the component is mounted, in the current
 * theme. `scenes` and `options` are read once; anything that changes over time
 * belongs in a ref that a callback reads.
 */
export function usePress(
  canvas: RefObject<HTMLCanvasElement | null>,
  scenes: ThemedScene[],
  options: Omit<PressOptions, 'scenes'> = {},
  onReady?: (press: Press) => void,
): RefObject<Press | null> {
  const press = useRef<Press | null>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme !== 'light';

  useEffect(() => {
    if (!canvas.current) return;
    const current = new Press(
      canvas.current,
      { ...options, scenes: inTheme(scenes, dark) },
      prefersStill(),
    );
    press.current = current;
    onReady?.(current);
    return () => {
      current.destroy();
      press.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once, see above
  }, []);

  useEffect(() => {
    press.current?.setScenes(inTheme(scenes, dark));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scenes are read once per theme
  }, [dark]);

  return press;
}
