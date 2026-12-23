import { Body, Heading, Screen } from '@/ui/screen';

/** Feature 4: year chart. Tapping a day will open /day/[date]. */
export default function YearScreen() {
  return (
    <Screen>
      <Heading>Your year</Heading>
      <Body muted>A chart of your days will be here.</Body>
    </Screen>
  );
}
