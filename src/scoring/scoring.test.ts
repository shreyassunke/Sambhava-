import { SAMPLE_RULESET } from './sample-ruleset';
import scoringCases from './scoring-cases.json';
import {
  addDays,
  dayOf,
  isDateString,
  rateDay,
  validateRuleset,
  type Answers,
  type Ruleset,
} from './scoring';

const file = scoringCases as unknown as {
  rulesets: Record<string, Ruleset>;
  cases: { ruleset: string; answers: Answers; expected: string }[];
};

function outcome(ruleset: Ruleset, answers: Answers): string {
  const result = rateDay(ruleset, answers);
  return result.status === 'rated' ? result.rating : result.status;
}

const sample = (): Ruleset => JSON.parse(JSON.stringify(SAMPLE_RULESET));

/** An ordinary day: no Bad, Good or Great majority. */
const NEUTRAL: Answers = {
  sleep: 7,
  moved: true,
  learned: false,
  scrolling: 2,
  connected: false,
  hurt: false,
};

describe('generated cases', () => {
  test('every case matches', () => {
    const wrong = file.cases.filter((c) => outcome(file.rulesets[c.ruleset]!, c.answers) !== c.expected);
    expect(wrong).toEqual([]);
  });

  test('cover every outcome', () => {
    expect(new Set(file.cases.map((c) => c.expected))).toEqual(
      new Set(['incomplete', 'unrated', 'bad', 'avg', 'good', 'great']),
    );
  });

  test('use valid rulesets, including the current sample', () => {
    for (const ruleset of Object.values(file.rulesets)) expect(validateRuleset(ruleset)).toEqual([]);
    expect(file.rulesets.sample).toEqual(SAMPLE_RULESET);
  });
});

describe('order of checks', () => {
  test('an unanswered item beats a dealbreaker', () => {
    expect(rateDay(SAMPLE_RULESET, { hurt: true })).toEqual({
      status: 'incomplete',
      missingItemIds: ['sleep', 'moved', 'learned', 'scrolling', 'connected'],
    });
  });

  test('a dealbreaker beats a great day, and too few rules', () => {
    const great = { sleep: 8, moved: true, learned: true, scrolling: 0, connected: true };
    expect(outcome(SAMPLE_RULESET, { ...great, hurt: false })).toBe('great');
    expect(rateDay(SAMPLE_RULESET, { ...great, hurt: true })).toMatchObject({
      rating: 'bad',
      reason: 'dealbreaker',
    });
    const skipped = Object.fromEntries(Object.keys(great).map((id) => [id, 'skipped' as const]));
    expect(outcome(SAMPLE_RULESET, { ...skipped, hurt: true })).toBe('bad');
  });

  test('too few rules left is unrated and says which level', () => {
    const result = rateDay(SAMPLE_RULESET, { ...NEUTRAL, sleep: 'skipped', learned: 'skipped' });
    expect(result).toMatchObject({ status: 'unrated', tooFew: ['good'] });
  });

  test('exactly half is not a majority', () => {
    // Bad: short sleep and no movement, but not scrolling or hurt = 2 of 4.
    expect(rateDay(SAMPLE_RULESET, { ...NEUTRAL, sleep: 5, moved: false })).toMatchObject({
      rating: 'avg',
      reason: 'noMajority',
      tallies: { bad: { met: 2, usable: 4, majority: false } },
    });
  });

  test('a skip leaves the count, so 2 of 3 becomes a majority', () => {
    expect(outcome(SAMPLE_RULESET, { ...NEUTRAL, sleep: 5, moved: false, scrolling: 'skipped' })).toBe(
      'bad',
    );
  });

  test('an answer of the wrong kind counts as unanswered', () => {
    expect(outcome(SAMPLE_RULESET, { ...NEUTRAL, sleep: true })).toBe('incomplete');
    expect(outcome(SAMPLE_RULESET, { ...NEUTRAL, sleep: NaN })).toBe('incomplete');
  });
});

describe('default sleep rules', () => {
  test.each([
    [5.99, 'met', 'notMet'],
    [6, 'notMet', 'notMet'],
    [7.99, 'notMet', 'notMet'],
    [8, 'notMet', 'met'],
    [9.99, 'notMet', 'met'],
    [10, 'notMet', 'notMet'],
  ])('%s hours: bad %s, good %s', (sleep, bad, good) => {
    const result = rateDay(SAMPLE_RULESET, { ...NEUTRAL, sleep });
    if (result.status !== 'rated') throw new Error('expected a rating');
    expect(result.tallies.bad.outcomes[1]).toBe(bad);
    expect(result.tallies.good.outcomes[0]).toBe(good);
  });
});

describe('dates', () => {
  test('a log before 3 a.m. belongs to the previous day', () => {
    expect(dayOf(new Date(2027, 0, 2, 2, 59, 59))).toBe('2027-01-01');
    expect(dayOf(new Date(2027, 0, 2, 3, 0, 0))).toBe('2027-01-02');
    expect(dayOf(new Date(2027, 0, 1, 0, 0, 0))).toBe('2026-12-31');
    expect(dayOf(new Date(2028, 2, 1, 1, 0, 0))).toBe('2028-02-29');
  });

  test('addDays crosses months, years and daylight saving changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2027-03-14', 1)).toBe('2027-03-15');
    expect(addDays('2027-11-07', 1)).toBe('2027-11-08');
  });

  test('isDateString only accepts real dates', () => {
    expect(isDateString('2027-01-02')).toBe(true);
    for (const bad of ['2027-02-29', '2027-13-01', '2027-1-2', '', null, 20270102]) {
      expect(isDateString(bad)).toBe(false);
    }
  });
});

describe('validateRuleset', () => {
  test('accepts the sample', () => expect(validateRuleset(SAMPLE_RULESET)).toEqual([]));

  test.each<[string, (r: Ruleset) => void, string]>([
    ['no items', (r) => (r.items = []), 'Add at least one thing to log.'],
    [
      'seven items',
      (r) => r.items.push({ id: 'x', label: 'X', tag: 'mind', kind: 'yesno' }),
      'You can log up to 6 things a day. You have 7.',
    ],
    ['blank name', (r) => (r.items[0]!.label = '  '), 'Thing 1 needs a name.'],
    ['repeated name', (r) => (r.items[1]!.label = 'sleep'), 'Two things are both called "sleep".'],
    ['bad tag', (r) => (r.items[0]!.tag = 'x' as never), 'Tag "Sleep" as Mind, Body or Soul.'],
    ['two rules', (r) => r.rules.good.pop(), 'Good needs 3 to 5 rules. It has 2.'],
    [
      'unknown item',
      (r) => (r.rules.bad[1]!.itemId = 'gone'),
      "Bad rule 2 is about something you don't log.",
    ],
    [
      'yes/no rule on a number',
      (r) => (r.rules.bad[1]!.condition = { type: 'is', value: true }),
      'Bad rule 2 needs a number to compare "Sleep" with.',
    ],
    [
      'number rule on a yes/no',
      (r) => (r.rules.bad[2]!.condition = { type: 'below', value: 1 }),
      'Bad rule 3 needs a yes or no, because "Moved my body" is a yes/no.',
    ],
    [
      'reversed range',
      (r) => (r.rules.good[0]!.condition = { type: 'between', min: 10, max: 8 }),
      'Good rule 1 needs its first number to be smaller than its second.',
    ],
    ['missing number', (r) => (r.rules.bad[1]!.condition = { type: 'below', value: NaN }), 'Bad rule 2 needs a number.'],
    ['repeated rule', (r) => r.rules.good.push(r.rules.good[0]!), 'Good rule 4 repeats another Good rule.'],
    [
      'dealbreaker outside Bad',
      (r) => (r.rules.good[0]!.dealbreaker = true),
      "Good rule 1 can't be a dealbreaker. Only Bad rules can.",
    ],
  ])('%s', (_name, change, message) => {
    const ruleset = sample();
    change(ruleset);
    expect(validateRuleset(ruleset)).toContain(message);
  });

  test('never throws on junk', () => {
    for (const junk of [null, 1, 'x', [], {}, { items: [null], rules: { bad: [null, {}] } }]) {
      expect(validateRuleset(junk).length).toBeGreaterThan(0);
    }
  });
});
