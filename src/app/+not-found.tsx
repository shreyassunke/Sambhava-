import { Stack, useRouter } from 'expo-router';

import { Button } from '@/ui/button';
import { Body, Screen } from '@/ui/screen';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Body>There is no page here.</Body>
      <Button label="Go to Today" onPress={() => router.replace('/')} />
    </Screen>
  );
}
