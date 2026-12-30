import { Inter, JetBrains_Mono } from 'next/font/google';

/** Everything that is read, and the letters the print engine draws. */
export const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
});
