import { IBM_Plex_Mono, Inter, Manrope, Newsreader } from 'next/font/google';

// Downloaded when the app is built and served by the app itself, so no page asks Google for a font.
const headline = Manrope({ subsets: ['latin'], variable: '--font-headline' });
const serif = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-serif',
});
const text = Inter({ subsets: ['latin'], variable: '--font-text' });
const figures = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-figures',
});

export const fontVariables = `${headline.variable} ${serif.variable} ${text.variable} ${figures.variable}`;
