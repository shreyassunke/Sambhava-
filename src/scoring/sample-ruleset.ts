import type { Ruleset } from './scoring';

/** The editable starting point offered to new users. */
export const SAMPLE_RULESET: Ruleset = {
  items: [
    { id: 'sleep', label: 'Sleep', tag: 'body', kind: 'number', unit: 'hours' },
    { id: 'moved', label: 'Moved my body', tag: 'body', kind: 'yesno' },
    { id: 'learned', label: 'Learned or made something', tag: 'mind', kind: 'yesno' },
    { id: 'scrolling', label: 'Scrolling', tag: 'mind', kind: 'number', unit: 'hours' },
    { id: 'connected', label: 'Connected with someone', tag: 'soul', kind: 'yesno' },
    { id: 'hurt', label: 'Hurt someone', tag: 'soul', kind: 'yesno' },
  ],
  rules: {
    bad: [
      { itemId: 'hurt', condition: { type: 'is', value: true }, dealbreaker: true },
      { itemId: 'sleep', condition: { type: 'below', value: 6 } },
      { itemId: 'moved', condition: { type: 'is', value: false } },
      { itemId: 'scrolling', condition: { type: 'atLeast', value: 4 } },
    ],
    good: [
      { itemId: 'sleep', condition: { type: 'between', min: 8, max: 10 } },
      { itemId: 'moved', condition: { type: 'is', value: true } },
      { itemId: 'learned', condition: { type: 'is', value: true } },
    ],
    great: [
      { itemId: 'learned', condition: { type: 'is', value: true } },
      { itemId: 'connected', condition: { type: 'is', value: true } },
      { itemId: 'scrolling', condition: { type: 'atMost', value: 1 } },
    ],
  },
};
