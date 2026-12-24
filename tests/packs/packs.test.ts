import { describe, expect, it } from 'vitest';
import { cancelledApprovals, findPack, listPacks } from '@/packs';
import { fingerprintOf } from '@/packs/fingerprint';
import { loadPack } from '@/packs/load-pack';
import india from '@/packs/data/india.json';
import { countryPackSchema } from '@/schemas';

type Json = Record<string, unknown>;
interface EditablePack extends Json {
  rules: { id: string; country: string; versions: Json[] }[];
}

const RULE = 'IN-NON-DISCLOSURE-01';
const copyPack = () => structuredClone(india) as unknown as EditablePack;

function firstVersion(pack: EditablePack, id = RULE): Json {
  const version = pack.rules.find((rule) => rule.id === id)?.versions[0];
  if (!version) throw new Error('Fixture rule missing');
  return version;
}

/** Changes one version of the India pack and reports whether the pack is still accepted. */
function acceptsWith(change: (version: Json, pack: EditablePack) => void, id = RULE): boolean {
  const pack = copyPack();
  change(firstVersion(pack, id), pack);
  return countryPackSchema.safeParse(pack).success;
}

const approve = (version: Json, id = RULE) => {
  version['approval'] = {
    by: 'Test person',
    on: '2026-12-25',
    fingerprint: fingerprintOf(id, version),
  };
};

describe('country packs', () => {
  it('loads the India and fictional packs', () => {
    expect(listPacks().map((pack) => pack.id)).toEqual(['india', 'meridia']);
    expect(findPack('meridia')?.fictional).toBe(true);
    expect(findPack('nowhere')).toBeUndefined();
  });

  it('accepts the unchanged pack, so the refusals below are real', () => {
    expect(acceptsWith(() => undefined)).toBe(true);
  });

  it.each(['sourceUrl', 'sourceType', 'startDate', 'verification', 'triggerDate', 'citation'])(
    'F6.1 refuses a version without %s',
    (field) => {
      expect(acceptsWith((version) => Reflect.deleteProperty(version, field))).toBe(false);
    },
  );

  it('F6.5 refuses an unknown check type', () => {
    expect(acceptsWith((version) => (version['check'] = { type: 'win-prediction' }))).toBe(false);
  });

  it('refuses a rule for another country', () => {
    expect(
      acceptsWith((_, pack) => {
        pack.rules.forEach((rule) => (rule.country = 'XM'));
      }),
    ).toBe(false);
  });

  it('refuses an end date on or before the start date, and an impossible date', () => {
    expect(acceptsWith((version) => (version['endDate'] = version['startDate']))).toBe(false);
    expect(acceptsWith((version) => (version['startDate'] = '2024-02-30'))).toBe(false);
  });

  it('refuses a letter placeholder that no letter may fill', () => {
    const change = (_: Json, pack: EditablePack) =>
      ((pack['letter'] as Json)['request'] = 'Pay {{anything}}');
    expect(acceptsWith(change)).toBe(false);
  });

  it('keeps the 2020 circular ended and unverified', () => {
    const circular = findPack('india')?.rules.find((rule) => rule.id === 'IN-RATIO-CIRCULAR-01');
    expect(circular?.versions[0]).toMatchObject({
      endDate: '2024-05-29',
      verification: { verified: false },
      approval: null,
    });
  });
});

describe('F13 rule versions', () => {
  it('F13.2 refuses to verify an unofficial copy or approve an unverified version', () => {
    expect(acceptsWith((version) => (version['sourceType'] = 'copy'))).toBe(false);
    const approveCopy = (version: Json) => {
      approve(version, 'IN-RATIO-CIRCULAR-01');
    };
    expect(acceptsWith(approveCopy, 'IN-RATIO-CIRCULAR-01')).toBe(false);
  });

  it('F13.2 refuses an approval without a name', () => {
    const blankName = (version: Json) => {
      approve(version);
      (version['approval'] as Json)['by'] = '';
    };
    expect(acceptsWith(blankName)).toBe(false);
  });

  it('F13.5 keeps a matching approval, and cancels it when the text changes', () => {
    const pack = copyPack();
    const version = firstVersion(pack);
    approve(version);
    expect(loadPack(pack).cancelledApprovals).toEqual([]);

    version['startDate'] = '2020-01-01';
    const edited = loadPack(pack);
    expect(edited.cancelledApprovals).toEqual([`${RULE} v1`]);
    const rule = edited.pack.rules.find((item) => item.id === RULE);
    expect(rule?.versions[0]?.approval).toBeNull();
  });

  it('F13.5 has no approval in the real packs that was cancelled by an edit', () => {
    expect(cancelledApprovals()).toEqual([]);
  });

  it('accepts a later update or removal, and refuses a gap or a second introduction', () => {
    const addVersion = (change: Json) => (version: Json, pack: EditablePack) => {
      const rule = pack.rules.find((item) => item.id === RULE);
      rule?.versions.push({ ...version, version: 2, change: 'updated', ...change });
    };
    expect(acceptsWith(addVersion({ startDate: '2027-01-01' }))).toBe(true);
    expect(acceptsWith(addVersion({ change: 'removed', check: null }))).toBe(true);
    expect(acceptsWith(addVersion({ change: 'removed' }))).toBe(false);
    expect(acceptsWith(addVersion({ version: 3 }))).toBe(false);
    expect(acceptsWith(addVersion({ change: 'introduced' }))).toBe(false);
  });
});
