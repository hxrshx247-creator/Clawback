import { createHash } from 'node:crypto';

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, item]) => [key, sortKeys(item)]),
  );
}

/** Identifies the exact rule text a person approved. Everything but the approval itself counts. */
export function fingerprintOf(ruleId: string, version: object): string {
  const content = { ...version, approval: null };
  return createHash('sha256')
    .update(JSON.stringify(sortKeys({ ruleId, content })))
    .digest('hex');
}
