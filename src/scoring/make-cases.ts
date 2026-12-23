/**
 * Generates scoring-cases.json. Run with `npm run cases`, only after an
 * intended rule change.
 *
 * The expected results come from a second, separately written version of the
 * rules: each ruleset is paired with plain predicates, and nothing here calls
 * the engine. If the two ever disagree, the scoring tests fail.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { SAMPLE_RULESET } from './sample-ruleset';
import type { Answers, Ruleset } from './scoring';

type Expected = 'incomplete' | 'unrated' | 'bad' | 'avg' | 'good' | 'great';
/** [item the rule depends on, whether it is met] */
type Check = [item: string, met: (value: any) => boolean];

interface Subject {
  ruleset: Ruleset;
  /** Values to try for each item. Every combination becomes a case. */
  values: Record<string, (boolean | number | 'skipped')[]>;
  dealbreakers: Check[];
  bad: Check[];
  good: Check[];
  great: Check[];
}

const yes = (v: boolean) => v;
const no = (v: boolean) => !v;
const YN: (boolean | 'skipped')[] = [true, false, 'skipped'];

const subjects: Record<string, Subject> = {
  sample: {
    ruleset: SAMPLE_RULESET,
    values: {
      sleep: [5.9, 6, 8, 10, 'skipped'],
      moved: YN,
      learned: YN,
      scrolling: [1, 3.9, 4, 'skipped'],
      connected: YN,
      hurt: YN,
    },
    dealbreakers: [['hurt', yes]],
    bad: [
      ['hurt', yes],
      ['sleep', (h) => h < 6],
      ['moved', no],
      ['scrolling', (h) => h >= 4],
    ],
    good: [
      ['sleep', (h) => h >= 8 && h < 10],
      ['moved', yes],
      ['learned', yes],
    ],
    great: [
      ['learned', yes],
      ['connected', yes],
      ['scrolling', (h) => h <= 1],
    ],
  },
  // Bad and Good look at different items, so both can have a majority at once.
  independent: {
    ruleset: {
      items: ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({
        id,
        label: id.toUpperCase(),
        tag: 'mind',
        kind: 'yesno',
      })),
      rules: {
        bad: ['a', 'b', 'c'].map((itemId) => ({ itemId, condition: { type: 'is', value: true } })),
        good: ['d', 'e', 'f'].map((itemId) => ({ itemId, condition: { type: 'is', value: true } })),
        great: ['c', 'd', 'f'].map((itemId) => ({ itemId, condition: { type: 'is', value: true } })),
      },
    },
    values: { a: YN, b: YN, c: YN, d: YN, e: YN, f: YN },
    dealbreakers: [],
    bad: [['a', yes], ['b', yes], ['c', yes]],
    good: [['d', yes], ['e', yes], ['f', yes]],
    great: [['c', yes], ['d', yes], ['f', yes]],
  },
  // Four and five rules per level, and several rules about one number.
  numbers: {
    ruleset: {
      items: [
        { id: 'n', label: 'N', tag: 'body', kind: 'number' },
        { id: 'm', label: 'M', tag: 'soul', kind: 'number' },
        { id: 'p', label: 'P', tag: 'mind', kind: 'yesno' },
      ],
      rules: {
        bad: [
          { itemId: 'n', condition: { type: 'below', value: 3 } },
          { itemId: 'n', condition: { type: 'below', value: 5 } },
          { itemId: 'm', condition: { type: 'atMost', value: 2 } },
          { itemId: 'p', condition: { type: 'is', value: false } },
        ],
        good: [
          { itemId: 'n', condition: { type: 'atLeast', value: 4 } },
          { itemId: 'n', condition: { type: 'between', min: 5, max: 9 } },
          { itemId: 'm', condition: { type: 'atLeast', value: 2 } },
          { itemId: 'm', condition: { type: 'between', min: 3, max: 6 } },
          { itemId: 'p', condition: { type: 'is', value: true } },
        ],
        great: [
          { itemId: 'n', condition: { type: 'atLeast', value: 7 } },
          { itemId: 'm', condition: { type: 'atLeast', value: 5 } },
          { itemId: 'm', condition: { type: 'atMost', value: 6 } },
          { itemId: 'p', condition: { type: 'is', value: true } },
        ],
      },
    },
    values: {
      n: [0, 2.9, 3, 4, 4.9, 5, 7, 8.9, 9, 'skipped'],
      m: [0, 2, 2.1, 3, 5, 6, 6.1, 'skipped'],
      p: YN,
    },
    dealbreakers: [],
    bad: [['n', (v) => v < 3], ['n', (v) => v < 5], ['m', (v) => v <= 2], ['p', no]],
    good: [
      ['n', (v) => v >= 4],
      ['n', (v) => v >= 5 && v < 9],
      ['m', (v) => v >= 2],
      ['m', (v) => v >= 3 && v < 6],
      ['p', yes],
    ],
    great: [['n', (v) => v >= 7], ['m', (v) => v >= 5], ['m', (v) => v <= 6], ['p', yes]],
  },
};

function expectedFor(s: Subject, answers: Answers): Expected {
  if (s.ruleset.items.some((item) => !(item.id in answers))) return 'incomplete';

  const count = (checks: Check[]) => {
    const left = checks.filter(([item]) => answers[item] !== 'skipped');
    const yesVotes = left.filter(([item, met]) => met(answers[item])).length;
    return { left: left.length, wins: yesVotes > left.length - yesVotes, yesVotes };
  };
  if (count(s.dealbreakers).yesVotes > 0) return 'bad';

  const [bad, good, great] = [count(s.bad), count(s.good), count(s.great)];
  if (Math.min(bad.left, good.left) < 2) return 'unrated';
  if (bad.wins) return good.wins ? 'avg' : 'bad';
  if (!good.wins) return 'avg';
  return great.wins ? 'great' : 'good';
}

function combinations(values: Subject['values']): Answers[] {
  return Object.entries(values).reduce<Answers[]>(
    (partial, [id, options]) =>
      partial.flatMap((answers) => options.map((value) => ({ ...answers, [id]: value }))),
    [{}],
  );
}

const cases: { ruleset: string; answers: Answers; expected: Expected }[] = [];
for (const [name, subject] of Object.entries(subjects)) {
  const complete = combinations(subject.values);
  // Leaving out any one item must always give "incomplete", even with a dealbreaker.
  const incomplete = subject.ruleset.items.flatMap(({ id }) =>
    complete
      .filter((_, i) => i % 97 === 0)
      .map((answers) => Object.fromEntries(Object.entries(answers).filter(([key]) => key !== id))),
  );
  for (const answers of [{}, ...incomplete, ...complete]) {
    cases.push({ ruleset: name, answers, expected: expectedFor(subject, answers) });
  }
}

const rulesets = Object.fromEntries(Object.entries(subjects).map(([k, s]) => [k, s.ruleset]));
const output = `{
"rulesets": ${JSON.stringify(rulesets)},
"cases": [
${cases.map((c) => JSON.stringify(c)).join(',\n')}
]
}
`;
writeFileSync(join(__dirname, 'scoring-cases.json'), output);

const totals: Partial<Record<Expected, number>> = {};
for (const c of cases) totals[c.expected] = (totals[c.expected] ?? 0) + 1;
console.log(`Wrote ${cases.length} cases`, totals);
