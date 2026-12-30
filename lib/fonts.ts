import { JetBrains_Mono, Sofia_Sans, Young_Serif } from 'next/font/google';

/** Text and interface. */
export const sofiaSans = Sofia_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sofia-sans',
});

/** Headlines, and the letters the print engine draws. */
export const youngSerif = Young_Serif({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-young-serif',
});

export const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
});
