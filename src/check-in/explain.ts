import { describeRule } from '@/criteria/draft';
import {
  MIN_USABLE_RULES,
  type DayResult,
  type Rating,
  type Ruleset,
  type Tally,
} from '@/scoring/scoring';

const RATING_NAMES: Record<Rating, string> = {
  bad: 'Bad',
  avg: 'Avg',
  good: 'Good',
  great: 'Great',
};

export type FinishedResult = Exclude<DayResult, { status: 'incomplete' }>;

export function resultName(result: FinishedResult): string {
  return result.status === 'rated' ? RATING_NAMES[result.rating] : 'Unrated';
}

/** Why a day got its result, in plain language. */
export function explainResult(result: FinishedResult, ruleset: Ruleset): string {
  const { bad, good, great } = result.tallies;
  if (result.status === 'unrated') {
    const levels = result.tooFew.map((level) => RATING_NAMES[level]).join(' and ');
    return `After skips, fewer than ${MIN_USABLE_RULES} ${levels} rules were left, which is too few to rate the day.`;
  }
  switch (result.reason) {
    case 'dealbreaker': {
      const met = ruleset.rules.bad.filter(
        (rule, i) => rule.dealbreaker === true && bad.outcomes[i] === 'met',
      );
      const sentences = met.map((rule) => {
        const item = ruleset.items.find(({ id }) => id === rule.itemId);
        return `"${describeRule(item, rule.condition)}"`;
      });
      return `${sentences.join(' and ')} ${met.length === 1 ? 'is a dealbreaker' : 'are dealbreakers'}.`;
    }
    case 'badAndGoodMajority':
      return `${count(bad, 'Bad')} and ${count(good, 'Good')} were met. Both are more than half, so the day is Avg.`;
    case 'badMajority':
      return `${count(bad, 'Bad')} were met, which is more than half.`;
    case 'greatMajority':
      return `${count(good, 'Good')} and ${count(great, 'Great')} were met. Both are more than half.`;
    case 'goodMajority':
      return great.usable === 0
        ? `${count(good, 'Good')} were met, which is more than half. Every Great rule was skipped.`
        : `${count(good, 'Good')} were met, which is more than half. ${count(great, 'Great')} were met, and Great needs more than half.`;
    case 'noMajority':
      return `${count(bad, 'Bad')} and ${count(good, 'Good')} were met. Neither is more than half.`;
  }
}

function count({ met, usable }: Tally, name: string): string {
  return `${met} of ${usable} ${name} rules`;
}
