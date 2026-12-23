import { Stack } from 'expo-router';

import { Body, Heading, Screen } from '@/ui/screen';

/** Feature 2: create and edit criteria. */
export default function CriteriaScreen() {
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Your criteria' }} />
      <Heading>What a good day means</Heading>
      <Body muted>You will be able to choose what to log, and your Bad, Good and Great rules, here.</Body>
    </Screen>
  );
}
