import { DM_Sans, IBM_Plex_Mono, Instrument_Serif } from 'next/font/google';

// Downloaded when the app is built and served by the app itself, so no page asks Google for a font.
/** Large words. It has no rupee sign, so an amount is never set in it. */
const headline = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-headline',
});
/** Everything that is read or pressed. */
const text = DM_Sans({ subsets: ['latin'], axes: ['opsz'], variable: '--font-text' });
/** Everything that can be checked: amounts, dates, rule names and notes about them. */
const figures = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-figures',
});

export const fontVariables = `${headline.variable} ${text.variable} ${figures.variable}`;
