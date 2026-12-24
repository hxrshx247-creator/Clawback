import { amountsIn } from '@/schemas';
import type { SourceDocument } from '@/schemas';

/** Page text of the three documents. Page 1 is at index 0. */
export type ClaimPages = Record<SourceDocument, readonly string[]>;

export function withoutSpacing(text: string): string {
  return text.replace(/\s+/gu, '');
}

/** True when the quote is on that page. Only spacing may differ. */
export function isOnPage(pages: readonly string[], page: number, quote: string): boolean {
  const wanted = withoutSpacing(quote);
  const text = pages[page - 1];
  return wanted !== '' && text !== undefined && withoutSpacing(text).includes(wanted);
}

export function quoteHasAmount(quote: string, minor: number): boolean {
  return amountsIn(quote).includes(minor);
}

export function quoteHasNumber(quote: string, wanted: number): boolean {
  return [...quote.matchAll(/\d+/g)].some(([found]) => Number(found) === wanted);
}

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun'].concat([
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
]);

/** Checks the day, month and year separately, because documents print dates in many ways. */
export function quoteHasDate(quote: string, isoDate: string): boolean {
  const [year = '', month = '', day = ''] = isoDate.split('-');
  const numbers = [...quote.matchAll(/\d+/g)].map(([found]) => Number(found));
  const monthName = months[Number(month) - 1];
  return (
    (numbers.includes(Number(year)) || numbers.includes(Number(year) % 100)) &&
    numbers.includes(Number(day)) &&
    (numbers.includes(Number(month)) ||
      (monthName !== undefined && quote.toLowerCase().includes(monthName)))
  );
}
