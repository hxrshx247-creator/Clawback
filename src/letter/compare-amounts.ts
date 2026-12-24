import { amountsIn, type Currency, type MinorAmount } from '@/schemas';

/** Amounts written with a currency or with commas. Dates and claim numbers are left out. */
function moneyIn(text: string, currency: Currency): MinorAmount[] {
  const words = [currency.symbol.trim(), currency.code, 'Rs.', 'Rs', 'INR'];
  const marks = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const number = String.raw`\d[\d,]*(?:\.\d+)?`;
  const grouped = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?`;
  const pattern = new RegExp(`(?:${marks})\\s*${number}|\\b${grouped}`, 'gi');
  return [...text.matchAll(pattern)].flatMap(([found]) => amountsIn(found).slice(0, 1));
}

/** Amounts the user added to the letter, and amounts from the check that are gone. */
export function compareAmounts(
  original: string,
  edited: string,
  currency: Currency,
): { added: MinorAmount[]; removed: MinorAmount[] } {
  const without = (from: MinorAmount[], taken: MinorAmount[]) => {
    const left = [...from];
    for (const amount of taken) {
      const at = left.indexOf(amount);
      if (at !== -1) left.splice(at, 1);
    }
    return left;
  };
  const before = moneyIn(original, currency);
  const after = moneyIn(edited, currency);
  return { added: without(after, before), removed: without(before, after) };
}
