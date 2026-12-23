import type { DateString } from '@/scoring/scoring';

/** Midday avoids any daylight saving edge when turning a date into a Date. */
const toDate = (date: DateString) => new Date(`${date}T12:00:00`);

/** "Jan 2, 2027" */
export function mediumDate(date: DateString): string {
  return toDate(date).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

/** "Saturday, January 2" */
export function longDay(date: DateString): string {
  return toDate(date).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}
