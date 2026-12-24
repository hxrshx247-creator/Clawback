import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { actionLogEntrySchema, factOf, isoDateSchema, minorAmountSchema } from '@/schemas';

describe('primitives', () => {
  it('refuses fractions and negative amounts of money', () => {
    expect(minorAmountSchema.safeParse(3000000).success).toBe(true);
    expect(minorAmountSchema.safeParse(0.5).success).toBe(false);
    expect(minorAmountSchema.safeParse(-1).success).toBe(false);
  });

  it('accepts real calendar dates only', () => {
    expect(isoDateSchema.safeParse('2028-02-29').success).toBe(true);
    expect(isoDateSchema.safeParse('2026-02-29').success).toBe(false);
    expect(isoDateSchema.safeParse('24-12-2026').success).toBe(false);
  });
});

describe('facts', () => {
  const schema = factOf(z.string());

  it.each(['missing', 'unknown'])('has no value when %s', (status) => {
    expect(schema.safeParse({ value: null, status, source: null }).success).toBe(true);
    expect(schema.safeParse({ value: 'x', status, source: null }).success).toBe(false);
  });

  it.each(['extracted', 'confirmed', 'edited'])('has a value when %s', (status) => {
    expect(schema.safeParse({ value: 'x', status, source: null }).success).toBe(true);
    expect(schema.safeParse({ value: null, status, source: null }).success).toBe(false);
  });
});

describe('action log', () => {
  const entry = {
    at: '2026-12-24T16:00:00Z',
    actor: 'user',
    action: 'check-run',
    affectedIds: ['report-1'],
  };

  it('holds ids and refuses document text', () => {
    expect(actionLogEntrySchema.safeParse(entry).success).toBe(true);
    expect(actionLogEntrySchema.safeParse({ ...entry, text: 'Room rent' }).success).toBe(false);
    expect(
      actionLogEntrySchema.safeParse({ ...entry, affectedIds: ['Room rent, 4 days'] }).success,
    ).toBe(false);
  });
});
