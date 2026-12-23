import { useRouter } from 'expo-router';

import { Button } from '@/ui/button';
import { Screen } from '@/ui/screen';

export default function SettingsScreen() {
  const router = useRouter();
  return (
    <Screen>
      <Button kind="secondary" label="Your criteria" onPress={() => router.push('/criteria')} />
      <Button kind="secondary" label="Your data" onPress={() => router.push('/data')} />
    </Screen>
  );
}
