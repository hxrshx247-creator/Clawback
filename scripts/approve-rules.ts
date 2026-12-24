/**
 * Records a named person's approval of rule versions.
 *
 *   npm run rules:approve -- --by "Name" --on 2026-12-25 IN-COMMITTEE-01@1 XM-RATIO-BAN-01@1
 *   npm run rules:approve -- --by "Name" --on 2026-12-25 --all-verified
 *
 * Run it only when that person has approved those exact versions.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { format } from 'prettier';
import { fingerprintOf } from '../src/packs/fingerprint.ts';

interface StoredVersion {
  version: number;
  verification: { verified: boolean };
  approval: { by: string; on: string; fingerprint: string } | null;
}
interface StoredPack {
  rules: { id: string; versions: StoredVersion[] }[];
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    by: { type: 'string' },
    on: { type: 'string' },
    'all-verified': { type: 'boolean', default: false },
  },
});
const { by, on } = values;
if (!by?.trim() || !on || !/^\d{4}-\d{2}-\d{2}$/.test(on)) {
  throw new Error('Give the approver with --by and the date with --on YYYY-MM-DD');
}
const wanted = new Set(positionals);
if (wanted.size === 0 && !values['all-verified']) {
  throw new Error('Name the versions to approve, such as IN-COMMITTEE-01@1, or use --all-verified');
}

const folder = path.resolve(import.meta.dirname, '../src/packs/data');
const files = readdirSync(folder)
  .filter((name) => name.endsWith('.json'))
  .map((name) => {
    const file = path.join(folder, name);
    return { file, pack: JSON.parse(readFileSync(file, 'utf8')) as StoredPack };
  });

const approved: string[] = [];
for (const { pack } of files) {
  for (const rule of pack.rules) {
    for (const version of rule.versions) {
      const key = `${rule.id}@${version.version}`;
      const named = wanted.delete(key);
      if (!named && !(values['all-verified'] && version.approval === null)) continue;
      if (!version.verification.verified) {
        if (named) throw new Error(`${key} is not verified, so it cannot be approved`);
        continue;
      }
      version.approval = { by: by.trim(), on, fingerprint: fingerprintOf(rule.id, version) };
      approved.push(key);
    }
  }
}
if (wanted.size > 0) throw new Error(`Not found: ${[...wanted].join(', ')}`);

// Nothing is written unless every named version was approved.
for (const { file, pack } of files) {
  writeFileSync(
    file,
    await format(JSON.stringify(pack, null, 2), { parser: 'json', printWidth: 100 }),
  );
}
console.log(`Approved by ${by.trim()} on ${on}:\n${approved.join('\n') || 'nothing new'}`);
