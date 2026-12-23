import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  parseSavedData,
  pickTextFile,
  saveTextFile,
  store,
  StorageError,
  type SavedData,
} from '@/storage';
import { Button } from '@/ui/button';
import { mediumDate } from '@/ui/dates';
import { useTheme } from '@/ui/theme';

interface Message {
  text: string;
  details?: string[];
  problem?: boolean;
}

export default function DataScreen() {
  const theme = useTheme();
  const [data, setData] = useState<SavedData | null>(null);
  const [loadError, setLoadError] = useState<StorageError | null>(null);
  const [pending, setPending] = useState<{ text: string; data: SavedData } | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await store.load());
      setLoadError(null);
    } catch (error) {
      setLoadError(asStorageError(error));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function run(task: () => Promise<Message | null>) {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await task());
    } catch (error) {
      const { message: text, details } = asStorageError(error);
      setMessage({ text, details, problem: true });
    } finally {
      setBusy(false);
    }
  }

  const exportData = () =>
    run(async () => {
      await saveTextFile(fileName('sambhava'), await store.exportText());
      return { text: 'Export file created. Keep it somewhere safe.' };
    });

  const exportDamaged = () =>
    run(async () => {
      await saveTextFile(fileName('sambhava-damaged'), (await store.exportRaw()) ?? '');
      return { text: 'Copy created.' };
    });

  const chooseFile = () =>
    run(async () => {
      const text = await pickTextFile();
      if (text !== null) setPending({ text, data: parseSavedData(text) });
      return null;
    });

  const confirmImport = (text: string) =>
    run(async () => {
      const result = await store.importText(text);
      setPending(null);
      setCanUndo(result.canUndo);
      await load();
      return { text: 'Import finished.' };
    });

  const undoImport = () =>
    run(async () => {
      await store.undoImport();
      setCanUndo(false);
      await load();
      return { text: 'Import undone. Your earlier data is back.' };
    });

  const body = [styles.body, { color: theme.text }];
  const muted = [styles.body, { color: theme.textMuted }];
  const card = [styles.card, { backgroundColor: theme.surface, borderColor: theme.border }];

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Your data' }} />

      {loadError ? (
        <View role="alert" style={[card, { borderColor: theme.problem }]}>
          <Text style={[styles.heading, { color: theme.problem }]}>
            {loadError.code === 'unreadable' ? 'Your saved data is damaged.' : loadError.message}
          </Text>
          <Details lines={loadError.details} />
          <Text style={body}>
            Nothing has been deleted.
            {loadError.code === 'unreadable' &&
              ' Save a copy first, then import a recent export if you have one.'}
          </Text>
          <Button label="Save a copy" kind="secondary" disabled={busy} onPress={exportDamaged} />
        </View>
      ) : (
        <View style={styles.section}>
          <Text role="heading" style={[styles.heading, { color: theme.text }]}>
            On this device
          </Text>
          <Text style={body}>{data ? summary(data) : 'Opening your data…'}</Text>
          <Text style={muted}>
            Your data stays here and is never uploaded. Clearing your browser data removes it, so
            export a copy now and then.
          </Text>
          <Button label="Export a copy" disabled={busy || data === null} onPress={exportData} />
        </View>
      )}

      <View style={styles.section}>
        <Text role="heading" style={[styles.heading, { color: theme.text }]}>
          Bring in an export
        </Text>
        <Text style={muted}>Use this to move to a new device or browser.</Text>
        {pending ? (
          <View style={card}>
            <Text style={body}>This file has: {summary(pending.data)}</Text>
            <Text style={body}>
              Importing replaces everything on this device
              {data && !loadError ? `: ${summary(data)}` : '.'}
            </Text>
            <Button
              label="Replace with this file"
              disabled={busy}
              onPress={() => confirmImport(pending.text)}
            />
            <Button
              label="Cancel"
              kind="secondary"
              disabled={busy}
              onPress={() => setPending(null)}
            />
          </View>
        ) : (
          <Button label="Choose a file" kind="secondary" disabled={busy} onPress={chooseFile} />
        )}
      </View>

      <View aria-live="polite" style={styles.messages}>
        {message && (
          <>
            <Text style={[styles.body, { color: message.problem ? theme.problem : theme.text }]}>
              {message.text}
            </Text>
            <Details lines={message.details ?? []} />
          </>
        )}
        {canUndo && !pending && (
          <Button label="Undo import" kind="secondary" disabled={busy} onPress={undoImport} />
        )}
      </View>
    </ScrollView>
  );
}

function Details({ lines }: { lines: string[] }) {
  const theme = useTheme();
  const shown = lines.slice(0, 5);
  return (
    <>
      {shown.map((line, i) => (
        <Text key={i} style={[styles.detail, { color: theme.textMuted }]}>
          {line}
        </Text>
      ))}
      {lines.length > shown.length && (
        <Text style={[styles.detail, { color: theme.textMuted }]}>
          And {lines.length - shown.length} more.
        </Text>
      )}
    </>
  );
}

function summary({ days, rulesets }: SavedData): string {
  const dates = Object.keys(days).sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (first === undefined || last === undefined) {
    return rulesets.length === 0 ? 'Nothing saved yet.' : 'Criteria, and no logged days yet.';
  }
  if (first === last) return `1 logged day, ${mediumDate(first)}.`;
  return `${dates.length} logged days, from ${mediumDate(first)} to ${mediumDate(last)}.`;
}

function fileName(prefix: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${prefix}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

function asStorageError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;
  console.error(error);
  return new StorageError('failed', "That didn't work. Try again.");
}

const styles = StyleSheet.create({
  screen: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 24, gap: 36 },
  section: { gap: 12 },
  card: { gap: 12, padding: 16, borderWidth: 1, borderRadius: 12 },
  messages: { gap: 12 },
  heading: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  detail: { fontSize: 14, lineHeight: 20 },
});
