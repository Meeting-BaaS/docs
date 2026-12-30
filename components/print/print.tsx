'use client';

import { useRef } from 'react';
import { cn } from '@/lib/cn';
import type { PictureName } from './pictures';
import { type ThemedTone, usePress } from './use-press';

interface PrintProps {
  picture: PictureName;
  tone?: ThemedTone;
  className?: string;
  /** Described to screen readers; left out when the picture only decorates. */
  label?: string;
}

/** One printed picture, fitted inside its box. */
export function Print({
  picture,
  tone = 'page',
  className,
  label,
}: PrintProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  usePress(
    canvas,
    [
      {
        picture,
        tone,
        swim: picture === 'bass',
        box: (w, h) => {
          const width = Math.min(w, h * 1.5);
          return [(w - width) / 2, (h - width / 1.5) / 2, width, width / 1.5];
        },
      },
    ],
    {},
    (press) => canvas.current && press.followPointer(canvas.current),
  );
  return (
    <canvas
      ref={canvas}
      className={cn('block h-full w-full', className)}
      {...(label ? { role: 'img', 'aria-label': label } : {})}
    />
  );
}
