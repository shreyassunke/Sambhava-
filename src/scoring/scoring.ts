/**
 * Scoring engine. Pure functions only: no UI, storage or clock access.
 * The rules are described in CLAUDE.md under "How a day is rated".
 */

/** Bump after launch whenever a change could alter any day's rating. */
export const ENGINE_VERSION = 1;

export const MAX_ITEMS = 6;
export const MIN_RULES = 3;
export const MAX_RULES = 5;
/** Bad and Good each need this many rules left after skips to rate a day. */
export const MIN_USABLE_RULES = 2;
/** Local hour at which a new day begins. */
export const DAY_START_HOUR = 3;

export const TAGS = ['mind', 'body', 'soul'] as const;
export type Tag = (typeof TAGS)[number];

export const LEVELS = ['bad', 'good', 'great'] as const;
export type Level = (typeof LEVELS)[number];

export type Rating = 'bad' | 'avg' | 'good' | 'great';

/** Calendar date as YYYY-MM-DD. */
export type DateString = string;

export interface Item {
  id: string;
  label: string;
  tag: Tag;
  kind: 'yesno' | 'number';
  /** Shown after a number, such as "hours". */
  unit?: string;
}

export type Condition =
  | { type: 'is'; value: boolean }
  /** answer < value */
  | { type: 'below'; value: number }
  /** answer <= value */
  | { type: 'atMost'; value: number }
  /** answer >= value */
  | { type: 'atLeast'; value: number }
  /** min <= answer < max */
  | { type: 'between'; min: number; max: number };

export interface Rule {
  itemId: string;
  condition: Condition;
  /** Bad rules only: if this is met, the day is Bad whatever else happened. */
  dealbreaker?: boolean;
}

export interface Ruleset {
  items: Item[];
  rules: Record<Level, Rule[]>;
}

export const SKIPPED = 'skipped';
export type Answer = boolean | number | typeof SKIPPED;
/** Keyed by item id. A missing key means the item has not been answered. */
export type Answers = Record<string, Answer>;

export type RuleOutcome = 'met' | 'notMet' | 'skipped';

export interface Tally {
  /** One entry per rule, in ruleset order. */
  outcomes: RuleOutcome[];
  met: number;
  /** Rules left once skipped items are removed. */
  usable: number;
  majority: boolean;
}

export type Reason =
  | 'dealbreaker'
  | 'badAndGoodMajority'
  | 'badMajority'
  | 'greatMajority'
  | 'goodMajority'
  | 'noMajority';

export type DayResult =
  | { status: 'incomplete'; missingItemIds: string[] }
  | { status: 'unrated'; tooFew: ('bad' | 'good')[]; tallies: Record<Level, Tally> }
  | { status: 'rated'; rating: Rating; reason: Reason; tallies: Record<Level, Tally> };

// ---------------------------------------------------------------------------
// Rating a day

/** True when the answer is a skip or the kind of value the item asks for. */
export function isValidAnswer(item: Item, answer: unknown): answer is Answer {
  if (answer === SKIPPED) return true;
  return item.kind === 'yesno' ? typeof answer === 'boolean' : isFiniteNumber(answer);
}

export function rateDay(ruleset: Ruleset, answers: Answers): DayResult {
  const missingItemIds = ruleset.items
    .filter((item) => !isValidAnswer(item, getAnswer(answers, item.id)))
    .map((item) => item.id);
  if (missingItemIds.length > 0) return { status: 'incomplete', missingItemIds };

  const tallies: Record<Level, Tally> = {
    bad: tally(ruleset.rules.bad, answers),
    good: tally(ruleset.rules.good, answers),
    great: tally(ruleset.rules.great, answers),
  };
  const rated = (rating: Rating, reason: Reason): DayResult => ({
    status: 'rated',
    rating,
    reason,
    tallies,
  });

  const dealbreakerMet = ruleset.rules.bad.some(
    (rule, i) => rule.dealbreaker === true && tallies.bad.outcomes[i] === 'met',
  );
  if (dealbreakerMet) return rated('bad', 'dealbreaker');

  const tooFew = (['bad', 'good'] as const).filter(
    (level) => tallies[level].usable < MIN_USABLE_RULES,
  );
  if (tooFew.length > 0) return { status: 'unrated', tooFew, tallies };

  if (tallies.bad.majority && tallies.good.majority) return rated('avg', 'badAndGoodMajority');
  if (tallies.bad.majority) return rated('bad', 'badMajority');
  if (tallies.good.majority) {
    return tallies.great.majority
      ? rated('great', 'greatMajority')
      : rated('good', 'goodMajority');
  }
  return rated('avg', 'noMajority');
}

function tally(rules: Rule[], answers: Answers): Tally {
  const outcomes = rules.map((rule): RuleOutcome => {
    const answer = getAnswer(answers, rule.itemId);
    if (answer === undefined || answer === SKIPPED) return 'skipped';
    return meets(rule.condition, answer) ? 'met' : 'notMet';
  });
  const met = outcomes.filter((o) => o === 'met').length;
  const usable = outcomes.filter((o) => o !== 'skipped').length;
  return { outcomes, met, usable, majority: met * 2 > usable };
}

function meets(condition: Condition, answer: boolean | number): boolean {
  if (condition.type === 'is') return answer === condition.value;
  if (typeof answer !== 'number') return false;
  switch (condition.type) {
    case 'below':
      return answer < condition.value;
    case 'atMost':
      return answer <= condition.value;
    case 'atLeast':
      return answer >= condition.value;
    case 'between':
      return answer >= condition.min && answer < condition.max;
  }
}

function getAnswer(answers: Answers, itemId: string): Answer | undefined {
  return Object.prototype.hasOwnProperty.call(answers, itemId) ? answers[itemId] : undefined;
}

// ---------------------------------------------------------------------------
// Dates

/** The day a log made at this local time belongs to. Before 3 a.m. is still yesterday. */
export function dayOf(localTime: Date): DateString {
  const date = formatDate(localTime.getFullYear(), localTime.getMonth(), localTime.getDate());
  return localTime.getHours() < DAY_START_HOUR ? addDays(date, -1) : date;
}

export function addDays(date: DateString, days: number): DateString {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  // UTC keeps daylight saving changes out of calendar arithmetic.
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return formatDate(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
}

export function isDateString(value: unknown): value is DateString {
  return (
    typeof value === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value
  );
}

function formatDate(year: number, monthIndex: number, day: number): DateString {
  const pad = (n: number, width: number) => String(n).padStart(width, '0');
  return `${pad(year, 4)}-${pad(monthIndex + 1, 2)}-${pad(day, 2)}`;
}

// ---------------------------------------------------------------------------
// Validating criteria

const LEVEL_NAMES: Record<Level, string> = { bad: 'Bad', good: 'Good', great: 'Great' };

/**
 * Checks criteria before they are saved. Returns plain-language problems, or an
 * empty list if the criteria are fine. Accepts anything, so imports can use it too.
 */
export function validateRuleset(input: unknown): string[] {
  if (!isObject(input) || !Array.isArray(input.items) || !isObject(input.rules)) {
    return ['These criteria are missing their questions or rules.'];
  }
  const errors: string[] = [];
  const itemsById = new Map<string, Item>();
  const labels = new Set<string>();

  if (input.items.length === 0) errors.push('Add at least one thing to log.');
  if (input.items.length > MAX_ITEMS) {
    errors.push(`You can log up to ${MAX_ITEMS} things a day. You have ${input.items.length}.`);
  }

  input.items.forEach((item: unknown, i) => {
    const place = `Thing ${i + 1}`;
    if (!isObject(item) || typeof item.id !== 'string' || item.id === '') {
      errors.push(`${place} is damaged. Remove it and add it again.`);
      return;
    }
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    if (label === '') errors.push(`${place} needs a name.`);
    else if (labels.has(label.toLowerCase())) errors.push(`Two things are both called "${label}".`);
    labels.add(label.toLowerCase());

    const name = label === '' ? place : `"${label}"`;
    if (!TAGS.some((tag) => tag === item.tag)) errors.push(`Tag ${name} as Mind, Body or Soul.`);
    if (item.unit !== undefined && typeof item.unit !== 'string') {
      errors.push(`The unit for ${name} must be text.`);
    }
    if (itemsById.has(item.id)) errors.push(`${name} shares an internal id with another thing.`);
    if (item.kind !== 'yesno' && item.kind !== 'number') {
      errors.push(`Choose whether ${name} is a yes/no or a number.`);
      return;
    }
    itemsById.set(item.id, item as unknown as Item);
  });

  for (const level of LEVELS) {
    const levelName = LEVEL_NAMES[level];
    const rules: unknown = input.rules[level];
    if (!Array.isArray(rules)) {
      errors.push(`${levelName} has no rules.`);
      continue;
    }
    if (rules.length < MIN_RULES || rules.length > MAX_RULES) {
      errors.push(`${levelName} needs ${MIN_RULES} to ${MAX_RULES} rules. It has ${rules.length}.`);
    }
    const seen = new Set<string>();
    rules.forEach((rule: unknown, i) => {
      const place = `${levelName} rule ${i + 1}`;
      const error = checkRule(rule, level, itemsById);
      if (error !== null) {
        errors.push(`${place} ${error}`);
        return;
      }
      const { itemId, condition } = rule as Rule;
      const key = JSON.stringify([itemId, conditionKey(condition)]);
      if (seen.has(key)) errors.push(`${place} repeats another ${levelName} rule.`);
      seen.add(key);
    });
  }
  return errors;
}

function checkRule(rule: unknown, level: Level, itemsById: Map<string, Item>): string | null {
  if (!isObject(rule) || !isObject(rule.condition)) return 'is not finished.';
  const item = typeof rule.itemId === 'string' ? itemsById.get(rule.itemId) : undefined;
  if (item === undefined) return "is about something you don't log.";
  if (rule.dealbreaker !== undefined && typeof rule.dealbreaker !== 'boolean') {
    return 'has a damaged dealbreaker setting.';
  }
  if (rule.dealbreaker === true && level !== 'bad') {
    return "can't be a dealbreaker. Only Bad rules can.";
  }

  const c = rule.condition;
  const name = `"${item.label}"`;
  if (c.type === 'is') {
    if (item.kind !== 'yesno') return `needs a number to compare ${name} with.`;
    return typeof c.value === 'boolean' ? null : `needs a yes or no for ${name}.`;
  }
  if (c.type !== 'below' && c.type !== 'atMost' && c.type !== 'atLeast' && c.type !== 'between') {
    return 'is not finished.';
  }
  if (item.kind !== 'number') return `needs a yes or no, because ${name} is a yes/no.`;
  if (c.type === 'between') {
    if (!isFiniteNumber(c.min) || !isFiniteNumber(c.max)) return 'needs two numbers.';
    return c.min < c.max ? null : 'needs its first number to be smaller than its second.';
  }
  return isFiniteNumber(c.value) ? null : 'needs a number.';
}

/** Same text for the same condition, whatever order its fields were written in. */
function conditionKey(c: Condition): string {
  return c.type === 'between' ? `between ${c.min} ${c.max}` : `${c.type} ${c.value}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
