import { SAMPLE_RULESET } from '@/scoring/sample-ruleset';
import { ENGINE_VERSION, rateDay, type Answers, type Ruleset } from '@/scoring/scoring';

import { FORMAT_VERSION, parseSavedData, type SavedData } from './format';
import { BACKUP_KEY, createQueue, createStore, DATA_KEY, rulesetForDate } from './store';

const FULL: Answers = {
  sleep: 8.5,
  moved: true,
  learned: true,
  scrolling: 0.5,
  connected: 'skipped',
  hurt: false,
};

function setup(at = new Date(2027, 0, 2, 12)) {
  const saved = new Map<string, string>();
  const clock = { now: at };
  const kv = {
    getItem: jest.fn(async (key: string) => saved.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => void saved.set(key, value)),
    removeItem: jest.fn(async (key: string) => void saved.delete(key)),
  };
  return { saved, clock, kv, store: createStore(kv, createQueue(), () => clock.now) };
}

function edited(label: string): Ruleset {
  const ruleset: Ruleset = JSON.parse(JSON.stringify(SAMPLE_RULESET));
  ruleset.items[0]!.label = label;
  return ruleset;
}

/** Two sets of criteria and two days, as a real user would have. */
async function populated() {
  const t = setup();
  await t.store.saveRuleset(SAMPLE_RULESET);
  await t.store.saveDay('2027-01-02', FULL);
  await t.store.saveRuleset(edited('Rest'));
  t.clock.now = new Date(2027, 0, 3, 12);
  await t.store.saveDay('2027-01-03', { sleep: 7 });
  return t;
}

describe('days', () => {
  test('save the date, answers, ruleset id and engine version, but no rating', async () => {
    const { store } = setup();
    const ruleset = await store.saveRuleset(SAMPLE_RULESET);
    await store.saveDay('2027-01-02', FULL);
    const { days } = await store.load();
    expect(days).toEqual({
      '2027-01-02': {
        date: '2027-01-02',
        answers: FULL,
        rulesetId: ruleset.id,
        engineVersion: ENGINE_VERSION,
      },
    });
    expect(rateDay(ruleset, days['2027-01-02']!.answers)).toMatchObject({ rating: 'great' });
  });

  test('only today and yesterday can be filled in, with the day starting at 3 a.m.', async () => {
    const { store, clock } = setup();
    await store.saveRuleset(SAMPLE_RULESET);
    await store.saveDay('2027-01-01', FULL);
    await expect(store.saveDay('2026-12-31', FULL)).rejects.toThrow('Only today and yesterday');
    await expect(store.saveDay('2027-01-03', FULL)).rejects.toThrow('Only today and yesterday');
    clock.now = new Date(2027, 0, 3, 2);
    await expect(store.saveDay('2027-01-03', FULL)).rejects.toThrow('Only today and yesterday');
    clock.now = new Date(2027, 0, 3, 3);
    await store.saveDay('2027-01-03', FULL);
  });

  test('need criteria and answers of the right kind', async () => {
    const { store } = setup();
    await expect(store.saveDay('2027-01-02', {})).rejects.toThrow('Set up your criteria');
    await store.saveRuleset(SAMPLE_RULESET);
    await expect(store.saveDay('2027-01-02', { sleep: true })).rejects.toMatchObject({
      details: ['"Sleep" needs a number.'],
    });
    await expect(store.saveDay('2027-01-02', { other: 1 })).rejects.toThrow('Some answers');
  });

  test('two saves at once both survive', async () => {
    const { store } = setup();
    await store.saveRuleset(SAMPLE_RULESET);
    await Promise.all([store.saveDay('2027-01-01', FULL), store.saveDay('2027-01-02', FULL)]);
    expect(Object.keys((await store.load()).days)).toHaveLength(2);
  });
});

describe('criteria', () => {
  test('first set starts today; an edit starts tomorrow and leaves logged days alone', async () => {
    const { store } = setup();
    const first = await store.saveRuleset(SAMPLE_RULESET);
    await store.saveDay('2027-01-02', FULL);
    const second = await store.saveRuleset(edited('Rest'));
    const data = await store.load();
    expect([first.startsOn, second.startsOn]).toEqual(['2027-01-02', '2027-01-03']);
    expect(data.rulesets[0]).toEqual(first);
    expect(data.days['2027-01-02']!.rulesetId).toBe(first.id);
    expect(rulesetForDate(data, '2027-01-01')?.id).toBe(first.id);
    expect(rulesetForDate(data, '2027-01-02')?.id).toBe(first.id);
    expect(rulesetForDate(data, '2027-01-03')?.id).toBe(second.id);
  });

  test('editing twice in a day keeps only the later edit', async () => {
    const { store } = setup();
    await store.saveRuleset(SAMPLE_RULESET);
    await store.saveRuleset(edited('Rest'));
    await store.saveRuleset(edited('Naps'));
    const { rulesets } = await store.load();
    expect(rulesets.map((r) => r.items[0]!.label)).toEqual(['Sleep', 'Naps']);
    expect(new Set(rulesets.map((r) => r.id)).size).toBe(2);
  });

  test('criteria a logged day used survive the clock moving back', async () => {
    const { store, clock } = await populated();
    clock.now = new Date(2027, 0, 2, 12);
    await store.saveRuleset(edited('Naps'));
    const data = await store.load();
    expect(data.rulesets.map((r) => r.items[0]!.label)).toEqual(['Sleep', 'Rest', 'Naps']);
    const jan3 = data.days['2027-01-03']!;
    expect(data.rulesets.find((r) => r.id === jan3.rulesetId)?.items[0]!.label).toBe('Rest');
    clock.now = new Date(2027, 0, 3, 13);
    expect((await store.saveDay('2027-01-03', { sleep: 6 })).rulesetId).toBe(jan3.rulesetId);
  });

  test('invalid criteria are refused with plain reasons', async () => {
    const { store, kv } = setup();
    await expect(store.saveRuleset({ ...SAMPLE_RULESET, items: [] })).rejects.toMatchObject({
      code: 'invalid',
      details: expect.arrayContaining(['Add at least one thing to log.']),
    });
    expect(kv.setItem).not.toHaveBeenCalled();
  });
});

describe('export and import', () => {
  test('moves everything to an empty device', async () => {
    const from = await populated();
    const to = setup();
    const { canUndo } = await to.store.importText(await from.store.exportText());
    expect(canUndo).toBe(false);
    expect(await to.store.load()).toEqual(await from.store.load());
    expect(await to.store.exportText()).toBe(await from.store.exportText());
  });

  test('an import can be undone', async () => {
    const from = await populated();
    const to = setup();
    await to.store.saveRuleset(edited('Mine'));
    const before = await to.store.load();
    const { canUndo } = await to.store.importText(await from.store.exportText());
    expect(canUndo).toBe(true);
    expect(await to.store.undoImport()).toEqual(before);
    expect(await to.store.load()).toEqual(before);
  });

  test('undo never restores something older than the last import', async () => {
    const t = setup();
    t.saved.set(BACKUP_KEY, 'stale');
    await t.store.importText(await (await populated()).store.exportText());
    await expect(t.store.undoImport()).rejects.toThrow('no import to undo');
  });

  test('a bad file changes nothing', async () => {
    const { store, saved } = await populated();
    const before = new Map(saved);
    const good = await store.exportText();
    const change = (f: (d: any) => void) => {
      const data = JSON.parse(good);
      f(data);
      return JSON.stringify(data);
    };
    const files = [
      '',
      '{}',
      'null',
      good.slice(0, -5),
      change((d) => (d.format = 'other')),
      change((d) => (d.version = FORMAT_VERSION + 1)),
      change((d) => (d.version = 0)),
      change((d) => delete d.days),
      change((d) => d.rulesets.pop()),
      change((d) => d.rulesets[0].rules.bad.pop() && d.rulesets[0].rules.bad.pop()),
      change((d) => (d.rulesets[1].id = d.rulesets[0].id)),
      change((d) => (d.days['2027-01-02'].date = '2027-01-01')),
      change((d) => (d.days['2027-02-30'] = { ...d.days['2027-01-02'], date: '2027-02-30' })),
      change((d) => (d.days['2027-01-02'].answers.sleep = 'lots')),
      change((d) => (d.days['2027-01-02'].engineVersion = ENGINE_VERSION + 1)),
    ];
    for (const file of files) {
      await expect(store.importText(file)).rejects.toMatchObject({ name: 'StorageError' });
    }
    expect(saved).toEqual(before);
  });

  test('accepts a file re-saved with a byte-order mark', async () => {
    const text = await (await populated()).store.exportText();
    expect(parseSavedData('\uFEFF' + text)).toEqual(parseSavedData(text));
  });
});

describe('protecting saved data', () => {
  test('unreadable data is never overwritten by a save, and import keeps a copy', async () => {
    const { store, saved } = setup();
    saved.set(DATA_KEY, '{"broken');
    await expect(store.load()).rejects.toMatchObject({ code: 'unreadable' });
    await expect(store.saveRuleset(SAMPLE_RULESET)).rejects.toMatchObject({ code: 'unreadable' });
    expect(await store.exportRaw()).toBe('{"broken');
    expect(saved.get(DATA_KEY)).toBe('{"broken');

    await store.importText(await (await populated()).store.exportText());
    expect([...saved.values()]).toContain('{"broken');
    expect(Object.keys((await store.load()).days)).toHaveLength(2);
  });

  test('a failed write leaves the old data, and later saves still work', async () => {
    const { store, kv } = await populated();
    const before = await store.load();
    kv.setItem.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await expect(store.saveDay('2027-01-03', FULL)).rejects.toMatchObject({ code: 'failed' });
    expect(await store.load()).toEqual(before);
    await store.saveDay('2027-01-03', FULL);
    expect((await store.load()).days['2027-01-03']!.answers).toEqual(FULL);
  });

  test('older formats are upgraded one step at a time', async () => {
    const text = await (await populated()).store.exportText();
    const steps: number[] = [];
    const step = (n: number) => (data: SavedData) => {
      steps.push(n);
      return data;
    };
    const upgraded = parseSavedData(text, { 1: step(1), 2: step(2) }, 3);
    expect(steps).toEqual([1, 2]);
    expect(upgraded).toEqual({ ...JSON.parse(text), version: 3 });
  });

  // Never edit this text. If it stops loading, testers have lost their data.
  test('data saved in format 1 still loads', () => {
    const rule = '{"itemId":"a","condition":{"type":"is","value":true}}';
    const number = (n: number) => `{"itemId":"n","condition":{"type":"below","value":${n}}}`;
    const rules = `[${rule},${number(1)},${number(2)}]`;
    const text = `{"format":"sambhava","version":1,"rulesets":[{"id":"criteria-1","startsOn":"2027-01-02","createdAt":"2027-01-02T20:00:00.000Z","items":[{"id":"a","label":"A","tag":"mind","kind":"yesno"},{"id":"n","label":"N","tag":"body","kind":"number","unit":"hours"}],"rules":{"bad":${rules},"good":${rules},"great":${rules}}}],"days":{"2027-01-02":{"date":"2027-01-02","answers":{"a":true,"n":"skipped"},"rulesetId":"criteria-1","engineVersion":1}}}`;
    const data = parseSavedData(text);
    expect(data.days['2027-01-02']!.answers).toEqual({ a: true, n: 'skipped' });
  });
});
