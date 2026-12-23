import { Stack, useLocalSearchParams } from 'expo-router';

import { isDateString } from '@/scoring/scoring';
import { longDay } from '@/ui/dates';
import { Body, Heading, Screen } from '@/ui/screen';

/** Feature 4: a day's answers, and why it got its rating. */
export default function DayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Day' }} />
      {isDateString(date) ? (
        <>
          <Heading>{longDay(date)}</Heading>
          <Body muted>This day's answers and rating will be here.</Body>
        </>
      ) : (
        <Body>That isn't a date Sambhava can show.</Body>
      )}
    </Screen>
  );
}
