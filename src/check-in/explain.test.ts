import { SAMPLE_RULESET } from '@/scoring/sample-ruleset';
import { rateDay, type Answers, type Ruleset } from '@/scoring/scoring';

import { explainResult, resultName } from './explain';

const ORDINARY: Answers = {
  sleep: 7,
  moved: true,
  learned: false,
  scrolling: 2,
  connected: false,
  hurt: false,
};

function read(change: Answers, ruleset: Ruleset = SAMPLE_RULESET): string {
  const result = rateDay(ruleset, { ...ORDINARY, ...change });
  if (result.status === 'incomplete') throw new Error('expected a finished day');
  return `${resultName(result)}: ${explainResult(result, ruleset)}`;
}

test('each result says why', () => {
  expect(read({})).toBe(
    'Avg: 0 of 4 Bad rules and 1 of 3 Good rules were met. Neither is more than half.',
  );
  expect(read({ hurt: true })).toBe('Bad: "Hurt someone: yes" is a dealbreaker.');
  expect(read({ sleep: 5, moved: false, scrolling: 5 })).toBe(
    'Bad: 3 of 4 Bad rules were met, which is more than half.',
  );
  expect(read({ sleep: 8 })).toBe(
    'Good: 2 of 3 Good rules were met, which is more than half. 0 of 3 Great rules were met, and Great needs more than half.',
  );
  expect(read({ learned: true, connected: true })).toBe(
    'Great: 2 of 3 Good rules and 2 of 3 Great rules were met. Both are more than half.',
  );
});

test('skips leave the counts, and too many leave the day unrated', () => {
  expect(read({ sleep: 5, moved: false, scrolling: 'skipped' })).toContain('2 of 3 Bad rules');
  expect(read({ sleep: 'skipped', moved: 'skipped' })).toBe(
    'Unrated: After skips, fewer than 2 Good rules were left, which is too few to rate the day.',
  );
  expect(read({ sleep: 'skipped', moved: 'skipped', scrolling: 'skipped' })).toContain(
    'fewer than 2 Bad and Good rules',
  );
});

test('a day that is both Bad and Good', () => {
  const ruleset: Ruleset = {
    ...SAMPLE_RULESET,
    rules: { ...SAMPLE_RULESET.rules, bad: SAMPLE_RULESET.rules.good },
  };
  expect(read({ sleep: 8 }, ruleset)).toContain('Both are more than half, so the day is Avg.');
});

test('a Good day with every Great rule skipped', () => {
  const ruleset: Ruleset = {
    ...SAMPLE_RULESET,
    rules: {
      ...SAMPLE_RULESET.rules,
      great: SAMPLE_RULESET.rules.great.filter((rule) => rule.itemId !== 'learned'),
    },
  };
  expect(read({ sleep: 8, connected: 'skipped', scrolling: 'skipped' }, ruleset)).toContain(
    'Every Great rule was skipped.',
  );
});

test('two dealbreakers are both named', () => {
  const [hurt, ...rest] = SAMPLE_RULESET.rules.bad;
  const ruleset: Ruleset = {
    ...SAMPLE_RULESET,
    rules: {
      ...SAMPLE_RULESET.rules,
      bad: [hurt!, ...rest.map((rule) => ({ ...rule, dealbreaker: true }))],
    },
  };
  expect(read({ hurt: true, sleep: 5 }, ruleset)).toBe(
    'Bad: "Hurt someone: yes" and "Sleep is under 6 hours" are dealbreakers.',
  );
});
