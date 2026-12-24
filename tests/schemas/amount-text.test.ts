import { describe, expect, it } from 'vitest';
import { amountsIn, formatAmount, parseAmount, type Currency } from '@/schemas';

const rupee: Currency = { code: 'INR', symbol: '₹', minorDigits: 2, grouping: 'indian' };

describe('amounts as text', () => {
  it.each([
    ['1,20,000.00', 12_000_000],
    ['Rs. 5,000', 500_000],
    ['₹8,000.5', 800_050],
    ['0.00', 0],
    ['', null],
    ['about 500', null],
    ['-500', null],
    ['1.234', null],
    ['5,000 or 6,000', null],
    ['99999999999999999999', null],
  ])('reads %j as %j', (text, minor) => {
    expect(parseAmount(text)).toBe(minor);
  });

  it('finds every amount in a passage', () => {
    expect(amountsIn('Room, 4 days 32,000.00 20,000.00, clause 4.1')).toEqual([
      400, 3_200_000, 2_000_000, 410,
    ]);
  });

  it.each([
    [0, '₹0'],
    [5, '₹0.05'],
    [99_900, '₹999'],
    [100_000, '₹1,000'],
    [12_000_000, '₹1,20,000'],
    [1_234_567_850, '₹1,23,45,678.50'],
  ])('writes %i the Indian way', (minor, text) => {
    expect(formatAmount(minor, rupee)).toBe(text);
  });

  it('groups by thousands where the pack says so', () => {
    const crown: Currency = { code: 'XMC', symbol: 'MC', minorDigits: 2, grouping: 'thousands' };
    expect(formatAmount(12_000_000, crown)).toBe('MC 120,000');
    expect(formatAmount(123_456_789, crown)).toBe('MC 1,234,567.89');
  });
});
