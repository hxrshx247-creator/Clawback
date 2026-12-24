import type { MinorAmount } from '@/schemas';

export function sumMinor(amounts: readonly MinorAmount[]): MinorAmount {
  return amounts.reduce((total, amount) => total + amount, 0);
}

/** amount × numerator ÷ denominator, rounded half up. Uses whole numbers throughout. */
export function scaleMinor(
  amount: MinorAmount,
  numerator: MinorAmount,
  denominator: MinorAmount,
): MinorAmount {
  const divisor = BigInt(denominator);
  return Number((BigInt(amount) * BigInt(numerator) * 2n + divisor) / (divisor * 2n));
}
