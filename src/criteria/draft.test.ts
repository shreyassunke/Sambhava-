import { SAMPLE_RULESET } from '@/scoring/sample-ruleset';
import { validateRuleset } from '@/scoring/scoring';

import {
  addItem,
  addRule,
  countRulesAbout,
  describeRule,
  EMPTY_DRAFT,
  parseNumber,
  removeItem,
  removeRule,
  sameCriteria,
  toDraft,
  toRuleset,
  updateItem,
  updateRule,
} from './draft';

const sample = () => toDraft(SAMPLE_RULESET);

test('opening and saving without changes gives back the same criteria', () => {
  expect(toRuleset(sample())).toEqual(SAMPLE_RULESET);
});

test('criteria can be built from nothing', () => {
  let draft = addItem(EMPTY_DRAFT, 'steps');
  draft = updateItem(draft, 'steps', { label: ' Steps ', tag: 'body', kind: 'number', unit: 'k ' });
  for (const level of ['bad', 'good', 'great'] as const) {
    ['1', '2', '3,5'].forEach((value, i) => {
      draft = addRule(draft, level, `${level}${i}`);
      draft = updateRule(draft, level, `${level}${i}`, { value });
    });
  }
  const ruleset = toRuleset(draft);
  expect(validateRuleset(ruleset)).toEqual([]);
  expect(ruleset.items).toEqual([
    { id: 'steps', label: 'Steps', tag: 'body', kind: 'number', unit: 'k' },
  ]);
  expect(ruleset.rules.good[2]).toEqual({
    itemId: 'steps',
    condition: { type: 'atLeast', value: 3.5 },
  });
});

test('an unfinished number is caught by validation, not saved as something else', () => {
  const draft = updateRule(sample(), 'bad', 'bad-1', { value: '' });
  expect(validateRuleset(toRuleset(draft))).toEqual(['Bad rule 2 needs a number.']);
});

test('removing an item removes its rules', () => {
  expect(countRulesAbout(sample(), 'sleep')).toBe(2);
  const draft = removeItem(sample(), 'sleep');
  expect(draft.items).toHaveLength(5);
  expect(countRulesAbout(draft, 'sleep')).toBe(0);
  expect(countRulesAbout(draft, 'moved')).toBe(2);
});

test('changing the kind of an item restarts its rules, but renaming does not', () => {
  const renamed = updateItem(sample(), 'sleep', { label: 'Rest', kind: 'number' });
  expect(renamed.rules).toEqual(sample().rules);
  const changed = updateItem(sample(), 'sleep', { kind: 'yesno' });
  expect(changed.rules.bad[1]).toMatchObject({ comparison: 'yes', value: '' });
  expect(changed.rules.bad[2]).toEqual(sample().rules.bad[2]);
  expect(toRuleset(changed).items[0]).not.toHaveProperty('unit');
});

test('pointing a rule at another kind of item restarts it, and keeps the dealbreaker', () => {
  const draft = updateRule(sample(), 'bad', 'bad-0', { itemId: 'sleep' });
  expect(draft.rules.bad[0]).toMatchObject({ comparison: 'atLeast', value: '', dealbreaker: true });
  const same = updateRule(sample(), 'bad', 'bad-1', { itemId: 'scrolling' });
  expect(same.rules.bad[1]).toMatchObject({ comparison: 'below', value: '6' });
});

test('a new rule starts with an item the level does not use yet', () => {
  expect(addRule(sample(), 'bad', 'new').rules.bad[4]?.itemId).toBe('learned');
  expect(addRule(EMPTY_DRAFT, 'bad', 'new')).toEqual(EMPTY_DRAFT);
});

test('sameCriteria notices real changes only', () => {
  expect(sameCriteria(sample(), updateItem(sample(), 'sleep', { label: 'Sleep ' }))).toBe(true);
  expect(sameCriteria(sample(), removeRule(sample(), 'bad', 'bad-0'))).toBe(false);
});

test.each([
  ['7.5', 7.5],
  [' 7,5 ', 7.5],
  ['10', 10],
  ['.5', 0.5],
  ['', NaN],
  ['1,000', NaN],
  ['six', NaN],
  ['1e3', NaN],
  ['1.2.3', NaN],
])('parseNumber(%j) is %s', (text, expected) => expect(parseNumber(text)).toBe(expected));

test('rules read as sentences', () => {
  const [sleep, moved] = SAMPLE_RULESET.items;
  const { bad, good } = SAMPLE_RULESET.rules;
  expect(describeRule(sleep, bad[1]!.condition)).toBe('Sleep is under 6 hours');
  expect(describeRule(sleep, good[0]!.condition)).toBe('Sleep is at least 8 and under 10 hours');
  expect(describeRule(moved, bad[2]!.condition)).toBe('Moved my body: no');
  expect(describeRule(sleep, { type: 'atMost', value: NaN })).toBe('Sleep is at most … hours');
});
