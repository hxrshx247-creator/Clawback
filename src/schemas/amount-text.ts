import type { MinorAmount } from './primitives';

export interface Currency {
  code: string;
  symbol: string;
  minorDigits: number;
  grouping: 'indian' | 'thousands';
}

/** Reads a printed amount such as "Rs. 1,20,000.00". Returns null when it is not one clear amount. */
export function parseAmount(text: string, minorDigits = 2): MinorAmount | null {
  const digits = text
    .trim()
    .replace(/^(?:rs\.?|inr|₹|[A-Z]{3})\s*/i, '')
    .replaceAll(',', '');
  const match = /^(\d+)(?:\.(\d+))?$/.exec(digits);
  const [, whole, fraction = ''] = match ?? [];
  if (whole === undefined || fraction.length > minorDigits) return null;
  const minor = Number(whole + fraction.padEnd(minorDigits, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Every amount printed in a passage. */
export function amountsIn(text: string): MinorAmount[] {
  return [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].flatMap(([found]) => {
    const amount = parseAmount(found.replace(/,$/, ''));
    return amount === null ? [] : [amount];
  });
}

/** The amount without a symbol, as it would be typed into a form. */
export function amountToText(minor: MinorAmount, currency: Currency): string {
  const digits = String(minor).padStart(currency.minorDigits + 1, '0');
  const cut = digits.length - currency.minorDigits;
  const whole = digits.slice(0, cut);
  const fraction = digits.slice(cut);
  const pattern = currency.grouping === 'indian' ? /\B(?=(\d\d)+$)/g : /\B(?=(\d{3})+$)/g;
  const head = currency.grouping === 'indian' ? whole.slice(0, -3) : whole;
  const tail = currency.grouping === 'indian' ? whole.slice(-3) : '';
  const grouped = head.replace(pattern, ',') + (head && tail ? ',' : '') + tail;
  return /[1-9]/.test(fraction) ? `${grouped}.${fraction}` : grouped;
}

/** ₹1,20,000 for India, or a code and a space where the symbol is a word. */
export function formatAmount(minor: MinorAmount, currency: Currency): string {
  const gap = /[A-Za-z]$/.test(currency.symbol) ? ' ' : '';
  return `${currency.symbol}${gap}${amountToText(minor, currency)}`;
}
