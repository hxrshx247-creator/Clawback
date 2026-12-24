import { Inter, Libre_Caslon_Condensed, Newsreader } from 'next/font/google';

// Downloaded when the app is built and served by the app itself, so no page asks Google for a font.
const headline = Libre_Caslon_Condensed({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-headline',
});
const serif = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-serif',
});
const text = Inter({ subsets: ['latin'], variable: '--font-text' });

export const fontVariables = `${headline.variable} ${serif.variable} ${text.variable}`;
