import { dayOf } from '@/scoring/scoring';
import { longDay } from '@/ui/dates';
import { Body, Heading, Screen } from '@/ui/screen';

/** Feature 3: daily check-in. */
export default function TodayScreen() {
  return (
    <Screen>
      <Heading>{longDay(dayOf(new Date()))}</Heading>
      <Body muted>Your daily check-in will be here.</Body>
    </Screen>
  );
}
