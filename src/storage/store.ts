import {
  addDays,
  dayOf,
  ENGINE_VERSION,
  validateRuleset,
  type Answers,
  type DateString,
  type Ruleset,
} from '@/scoring/scoring';

import {
  checkAnswers,
  emptyData,
  FORMAT_VERSION,
  parseSavedData,
  StorageError,
  type DayEntry,
  type SavedData,
  type StoredRuleset,
} from './format';

/** The part of AsyncStorage the store needs. */
export interface KeyValue {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** Runs one task at a time, so two saves can't overwrite each other. */
export type Lock = <T>(task: () => Promise<T>) => Promise<T>;

export const DATA_KEY = 'sambhava/data';
/** What the last import replaced. */
export const BACKUP_KEY = 'sambhava/before-import';

/** The criteria that apply on a date. The first set also covers any earlier day. */
export function rulesetForDate(data: SavedData, date: DateString): StoredRuleset | undefined {
  const started = data.rulesets.filter((r) => r.startsOn <= date);
  if (started.length === 0) return data.rulesets[0];
  return started.reduce((latest, r) => (r.startsOn >= latest.startsOn ? r : latest));
}

/** The criteria for logging a day. A day keeps the criteria it was first logged with. */
export function rulesetForLogging(data: SavedData, date: DateString): StoredRuleset | undefined {
  const usedId = data.days[date]?.rulesetId;
  return data.rulesets.find((r) => r.id === usedId) ?? rulesetForDate(data, date);
}

/**
 * All saved data is one JSON document, so every write either fully happens or
 * doesn't. Each change re-reads it first, which keeps two open tabs in step.
 */
export function createStore(kv: KeyValue, lock: Lock, now: () => Date) {
  const readRaw = () =>
    attempt(() => kv.getItem(DATA_KEY), "Your saved data couldn't be opened. Try again.");
  const write = (key: string, text: string) =>
    attempt(
      () => kv.setItem(key, text),
      "This couldn't be saved. Your device may be out of space, or the browser may be blocking storage.",
    );

  async function load(): Promise<SavedData> {
    const raw = await readRaw();
    return raw === null ? emptyData() : parseSavedData(raw);
  }

  /** `change` must return new data, or throw to leave everything as it was. */
  function update<T>(change: (data: SavedData) => { data: SavedData; result: T }): Promise<T> {
    return lock(async () => {
      const raw = await readRaw();
      // Throws if the saved data can't be read, so it is never overwritten.
      const current = raw === null ? emptyData() : parseSavedData(raw);
      const { data, result } = change(current);
      const text = JSON.stringify(data);
      parseSavedData(text); // Never save something the app couldn't open again.
      if (raw !== null) await keepOldFormat(raw);
      await write(DATA_KEY, text);
      return result;
    });
  }

  /** Before the first write after a format upgrade, keep the original. */
  async function keepOldFormat(raw: string) {
    const { version } = JSON.parse(raw) as SavedData;
    if (version < FORMAT_VERSION) await write(`sambhava/format-${version}`, raw);
  }

  return {
    load,

    /**
     * The first criteria start today. Later edits start tomorrow, and replace
     * an earlier edit that hasn't started yet.
     */
    saveRuleset(ruleset: Ruleset): Promise<StoredRuleset> {
      return update((data) => {
        const errors = validateRuleset(ruleset);
        if (errors.length > 0) {
          throw new StorageError('invalid', 'These criteria need a few fixes.', errors);
        }
        const time = now();
        const today = dayOf(time);
        const usedIds = new Set(Object.values(data.days).map((day) => day.rulesetId));
        const kept = data.rulesets.filter(
          (r, i) => i === 0 || r.startsOn <= today || usedIds.has(r.id),
        );
        const saved: StoredRuleset = {
          id: newId(time, data.rulesets),
          startsOn: data.rulesets.length === 0 ? today : addDays(today, 1),
          createdAt: time.toISOString(),
          items: ruleset.items,
          rules: ruleset.rules,
        };
        return { data: { ...data, rulesets: [...kept, saved] }, result: saved };
      });
    },

    /** Saves all of a day's answers so far. Only today and yesterday can be filled in. */
    saveDay(date: DateString, answers: Answers): Promise<DayEntry> {
      return update((data) => {
        const today = dayOf(now());
        if (date !== today && date !== addDays(today, -1)) {
          throw new StorageError('invalid', 'Only today and yesterday can be filled in.');
        }
        const ruleset = rulesetForLogging(data, date);
        if (ruleset === undefined) {
          throw new StorageError('invalid', 'Set up your criteria before logging a day.');
        }
        const errors = checkAnswers(ruleset, answers);
        if (errors.length > 0) {
          throw new StorageError('invalid', 'Some answers need a fix.', errors);
        }
        const day: DayEntry = {
          date,
          answers,
          rulesetId: ruleset.id,
          engineVersion: ENGINE_VERSION,
        };
        return { data: { ...data, days: { ...data.days, [date]: day } }, result: day };
      });
    },

    async exportText(): Promise<string> {
      return JSON.stringify(await load(), null, 2);
    },

    /** The saved text exactly as it is, for when `load` can't read it. */
    exportRaw: readRaw,

    /** Replaces everything with an exported file. What was here is kept for undoImport. */
    importText(text: string): Promise<{ data: SavedData; canUndo: boolean }> {
      return lock(async () => {
        const data = parseSavedData(text);
        const current = await readRaw();
        let canUndo = false;
        if (current === null) {
          await attempt(() => kv.removeItem(BACKUP_KEY), "The import couldn't start. Try again.");
        } else if (isReadable(current)) {
          await write(BACKUP_KEY, current);
          canUndo = true;
        } else {
          await write(`sambhava/unreadable-${now().toISOString()}`, current);
        }
        await write(DATA_KEY, JSON.stringify(data));
        return { data, canUndo };
      });
    },

    /** Swaps back to what the last import replaced. */
    undoImport(): Promise<SavedData> {
      return lock(async () => {
        const backup = await attempt(
          () => kv.getItem(BACKUP_KEY),
          "The earlier data couldn't be opened. Try again.",
        );
        if (backup === null) throw new StorageError('invalid', 'There is no import to undo.');
        const data = parseSavedData(backup);
        const current = await readRaw();
        await write(DATA_KEY, backup);
        if (current !== null) await write(BACKUP_KEY, current);
        return data;
      });
    },
  };
}

export type Store = ReturnType<typeof createStore>;

/** A lock for a single page or app. */
export function createQueue(): Lock {
  let last: Promise<unknown> = Promise.resolve();
  return (task) => {
    const next = last.then(task);
    last = next.catch(() => undefined);
    return next;
  };
}

function isReadable(text: string): boolean {
  try {
    parseSavedData(text);
    return true;
  } catch {
    return false;
  }
}

function newId(time: Date, existing: StoredRuleset[]): string {
  let n = time.getTime();
  while (existing.some((r) => r.id === `criteria-${n}`)) n++;
  return `criteria-${n}`;
}

async function attempt<T>(task: () => Promise<T>, message: string): Promise<T> {
  try {
    return await task();
  } catch {
    throw new StorageError('failed', message);
  }
}
