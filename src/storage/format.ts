import {
  ENGINE_VERSION,
  isDateString,
  isValidAnswer,
  validateRuleset,
  type Answers,
  type DateString,
  type Ruleset,
} from '@/scoring/scoring';

/**
 * The saved data format. An export file has exactly the same shape.
 * To change it: raise FORMAT_VERSION, add a step to MIGRATIONS that upgrades the
 * previous version, and add a test that loads a file saved in the old format.
 */
export const FORMAT_VERSION = 1;

export interface StoredRuleset extends Ruleset {
  id: string;
  /** First day these criteria apply to. */
  startsOn: DateString;
  /** ISO timestamp. */
  createdAt: string;
}

export interface DayEntry {
  date: DateString;
  answers: Answers;
  rulesetId: string;
  engineVersion: number;
}

export interface SavedData {
  format: 'sambhava';
  version: number;
  /** Oldest first. */
  rulesets: StoredRuleset[];
  days: Record<DateString, DayEntry>;
}

/** Takes data saved in version N (the key) and returns it in version N + 1. */
export type Migrations = Record<number, (data: any) => unknown>;
const MIGRATIONS: Migrations = {};

export type StorageErrorCode = 'unreadable' | 'newer' | 'invalid' | 'failed';

/** `message` is always plain language, safe to show to the user. */
export class StorageError extends Error {
  constructor(
    readonly code: StorageErrorCode,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

export function emptyData(): SavedData {
  return { format: 'sambhava', version: FORMAT_VERSION, rulesets: [], days: {} };
}

/** Reads saved or exported text. Throws a StorageError rather than dropping anything. */
export function parseSavedData(
  text: string,
  migrations: Migrations = MIGRATIONS,
  currentVersion = FORMAT_VERSION,
): SavedData {
  let data: unknown;
  try {
    // Some editors add an invisible byte-order mark when a file is re-saved.
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new StorageError('unreadable', "This isn't a complete Sambhava file.");
  }
  if (!isObject(data) || data.format !== 'sambhava' || !isPositiveInteger(data.version)) {
    throw new StorageError('unreadable', "This isn't a Sambhava file.");
  }
  if (data.version > currentVersion) throw newerError();

  for (let version = data.version; version < currentVersion; version++) {
    const migrate = migrations[version];
    if (migrate === undefined) throw new Error(`No migration from version ${version}`);
    data = { ...(migrate(data) as object), version: version + 1 };
  }

  const problems = findProblems(data as Record<string, unknown>);
  if (problems.length > 0) {
    throw new StorageError('unreadable', 'Some of this data is damaged.', problems);
  }
  const parsed = data as unknown as SavedData;
  if (Object.values(parsed.days).some((day) => day.engineVersion > ENGINE_VERSION)) {
    throw newerError();
  }
  return parsed;
}

function newerError() {
  return new StorageError(
    'newer',
    'This data comes from a newer version of Sambhava. Reload or update the app, then try again.',
  );
}

function findProblems(data: Record<string, unknown>): string[] {
  if (!Array.isArray(data.rulesets) || !isObject(data.days)) {
    return ['The criteria or days are missing.'];
  }
  const problems: string[] = [];
  const rulesets = new Map<string, StoredRuleset>();

  data.rulesets.forEach((ruleset: unknown, i) => {
    const place = `Criteria ${i + 1}`;
    if (
      !isObject(ruleset) ||
      typeof ruleset.id !== 'string' ||
      ruleset.id === '' ||
      !isDateString(ruleset.startsOn) ||
      typeof ruleset.createdAt !== 'string' ||
      Number.isNaN(Date.parse(ruleset.createdAt))
    ) {
      problems.push(`${place}: missing its id or dates.`);
      return;
    }
    if (rulesets.has(ruleset.id)) problems.push(`${place}: its id is used twice.`);
    const errors = validateRuleset(ruleset);
    problems.push(...errors.map((error) => `${place}: ${error}`));
    if (errors.length === 0) rulesets.set(ruleset.id, ruleset as unknown as StoredRuleset);
  });

  for (const [date, day] of Object.entries(data.days)) {
    if (
      !isDateString(date) ||
      !isObject(day) ||
      day.date !== date ||
      !isPositiveInteger(day.engineVersion) ||
      !isObject(day.answers)
    ) {
      problems.push(`${date}: this day is damaged.`);
      continue;
    }
    const ruleset = typeof day.rulesetId === 'string' ? rulesets.get(day.rulesetId) : undefined;
    if (ruleset === undefined) problems.push(`${date}: its criteria are missing.`);
    else problems.push(...checkAnswers(ruleset, day.answers).map((p) => `${date}: ${p}`));
  }
  return problems;
}

/** Partly answered days are fine. Answers to unknown items, or of the wrong kind, are not. */
export function checkAnswers(ruleset: Ruleset, answers: Record<string, unknown>): string[] {
  return Object.entries(answers).flatMap(([itemId, answer]) => {
    const item = ruleset.items.find(({ id }) => id === itemId);
    if (item === undefined) return ["There is an answer to something that isn't logged."];
    if (isValidAnswer(item, answer)) return [];
    return [`"${item.label}" needs ${item.kind === 'yesno' ? 'a yes or no' : 'a number'}.`];
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}
