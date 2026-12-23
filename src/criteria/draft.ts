import type { Condition, Item, Level, Rule, Ruleset } from '@/scoring/scoring';

/**
 * Criteria while they are being edited. Numbers stay as typed text, so a
 * half-finished rule can exist here but never in a saved ruleset.
 */
export interface Draft {
  items: DraftItem[];
  rules: Record<Level, DraftRule[]>;
}

export interface DraftItem extends Item {
  unit: string;
}

export type Comparison = 'yes' | 'no' | 'below' | 'atMost' | 'atLeast' | 'between';

export interface DraftRule {
  /** Only for telling rules apart on screen. */
  key: string;
  itemId: string;
  comparison: Comparison;
  /** The number, or the lower end for "between". */
  value: string;
  /** The upper end for "between". */
  max: string;
  dealbreaker: boolean;
}

export const EMPTY_DRAFT: Draft = { items: [], rules: { bad: [], good: [], great: [] } };

export function toDraft(ruleset: Ruleset): Draft {
  const rules = (level: Level) =>
    ruleset.rules[level].map((rule, i): DraftRule => ({
      key: `${level}-${i}`,
      itemId: rule.itemId,
      dealbreaker: rule.dealbreaker === true,
      ...fromCondition(rule.condition),
    }));
  return {
    items: ruleset.items.map((item) => ({ ...item, unit: item.unit ?? '' })),
    rules: { bad: rules('bad'), good: rules('good'), great: rules('great') },
  };
}

/** May be invalid: run validateRuleset on the result before saving it. */
export function toRuleset(draft: Draft): Ruleset {
  const rules = (level: Level) =>
    draft.rules[level].map((rule): Rule => ({
      itemId: rule.itemId,
      condition: toCondition(rule),
      ...(rule.dealbreaker && { dealbreaker: true }),
    }));
  return {
    items: draft.items.map(({ unit, ...item }) => ({
      ...item,
      label: item.label.trim(),
      ...(item.kind === 'number' && unit.trim() !== '' && { unit: unit.trim() }),
    })),
    rules: { bad: rules('bad'), good: rules('good'), great: rules('great') },
  };
}

export function addItem(draft: Draft, id: string): Draft {
  const item: DraftItem = { id, label: '', tag: 'mind', kind: 'yesno', unit: '' };
  return { ...draft, items: [...draft.items, item] };
}

/** Switching between yes/no and number restarts the comparison in that item's rules. */
export function updateItem(draft: Draft, id: string, change: Partial<Omit<DraftItem, 'id'>>): Draft {
  const before = draft.items.find((item) => item.id === id);
  const items = draft.items.map((item) => (item.id === id ? { ...item, ...change } : item));
  if (before === undefined || change.kind === undefined || change.kind === before.kind) {
    return { ...draft, items };
  }
  const { kind } = change;
  return {
    items,
    rules: mapRules(draft, (rules) =>
      rules.map((rule) => (rule.itemId === id ? { ...rule, ...blankComparison(kind) } : rule)),
    ),
  };
}

/** Also removes the rules about the item. */
export function removeItem(draft: Draft, id: string): Draft {
  return {
    items: draft.items.filter((item) => item.id !== id),
    rules: mapRules(draft, (rules) => rules.filter((rule) => rule.itemId !== id)),
  };
}

export function countRulesAbout(draft: Draft, itemId: string): number {
  return Object.values(draft.rules)
    .flat()
    .filter((rule) => rule.itemId === itemId).length;
}

/** Starts with an item this level has no rule about, where there is one. */
export function addRule(draft: Draft, level: Level, key: string): Draft {
  const used = new Set(draft.rules[level].map((rule) => rule.itemId));
  const item = draft.items.find(({ id }) => !used.has(id)) ?? draft.items[0];
  if (item === undefined) return draft;
  const rule: DraftRule = {
    key,
    itemId: item.id,
    dealbreaker: false,
    ...blankComparison(item.kind),
  };
  return { ...draft, rules: { ...draft.rules, [level]: [...draft.rules[level], rule] } };
}

export function updateRule(
  draft: Draft,
  level: Level,
  key: string,
  change: Partial<Omit<DraftRule, 'key'>>,
): Draft {
  const kindOf = (itemId: string) => draft.items.find((item) => item.id === itemId)?.kind;
  const rules = draft.rules[level].map((rule) => {
    if (rule.key !== key) return rule;
    const next = { ...rule, ...change };
    const kind = kindOf(next.itemId);
    return kind === undefined || kind === kindOf(rule.itemId)
      ? next
      : { ...next, ...blankComparison(kind) };
  });
  return { ...draft, rules: { ...draft.rules, [level]: rules } };
}

export function removeRule(draft: Draft, level: Level, key: string): Draft {
  const rules = draft.rules[level].filter((rule) => rule.key !== key);
  return { ...draft, rules: { ...draft.rules, [level]: rules } };
}

/** Ignores on-screen keys and stray spaces. */
export function sameCriteria(a: Draft, b: Draft): boolean {
  return JSON.stringify(toRuleset(a)) === JSON.stringify(toRuleset(b));
}

/** Accepts "7.5" and "7,5". Anything unclear, such as "1,000", is NaN. */
export function parseNumber(text: string): number {
  const trimmed = text.trim();
  if (!/^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(trimmed) || /,\d{3}$/.test(trimmed)) return NaN;
  return Number(trimmed.replace(',', '.'));
}

/** A rule as a sentence, such as "Sleep is under 6 hours". */
export function describeRule(item: Item | undefined, condition: Condition): string {
  const name = item?.label.trim() || 'Unnamed';
  if (condition.type === 'is') return `${name}: ${condition.value ? 'yes' : 'no'}`;
  const show = (n: number) => (Number.isNaN(n) ? '…' : String(n));
  const unit = item?.unit?.trim() ? ` ${item.unit.trim()}` : '';
  switch (condition.type) {
    case 'below':
      return `${name} is under ${show(condition.value)}${unit}`;
    case 'atMost':
      return `${name} is at most ${show(condition.value)}${unit}`;
    case 'atLeast':
      return `${name} is at least ${show(condition.value)}${unit}`;
    case 'between':
      return `${name} is at least ${show(condition.min)} and under ${show(condition.max)}${unit}`;
  }
}

export function toCondition({ comparison, value, max }: DraftRule): Condition {
  switch (comparison) {
    case 'yes':
    case 'no':
      return { type: 'is', value: comparison === 'yes' };
    case 'between':
      return { type: 'between', min: parseNumber(value), max: parseNumber(max) };
    default:
      return { type: comparison, value: parseNumber(value) };
  }
}

function fromCondition(c: Condition): Pick<DraftRule, 'comparison' | 'value' | 'max'> {
  if (c.type === 'is') return { comparison: c.value ? 'yes' : 'no', value: '', max: '' };
  if (c.type === 'between') return { comparison: c.type, value: String(c.min), max: String(c.max) };
  return { comparison: c.type, value: String(c.value), max: '' };
}

function blankComparison(kind: Item['kind']): Pick<DraftRule, 'comparison' | 'value' | 'max'> {
  return { comparison: kind === 'yesno' ? 'yes' : 'atLeast', value: '', max: '' };
}

function mapRules(draft: Draft, change: (rules: DraftRule[]) => DraftRule[]): Draft['rules'] {
  const { bad, good, great } = draft.rules;
  return { bad: change(bad), good: change(good), great: change(great) };
}
