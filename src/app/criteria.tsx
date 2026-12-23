import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  EMPTY_DRAFT,
  sameCriteria,
  toDraft,
  toRuleset,
  type Draft,
} from '@/criteria/draft';
import { CriteriaEditor } from '@/criteria/editor';
import { SAMPLE_RULESET } from '@/scoring/sample-ruleset';
import { addDays, dayOf, validateRuleset } from '@/scoring/scoring';
import { rulesetForDate, store, StorageError, type StoredRuleset } from '@/storage';
import { Button } from '@/ui/button';
import { mediumDate } from '@/ui/dates';
import { Body, Heading, Screen } from '@/ui/screen';
import { useTheme } from '@/ui/theme';

/** Unsaved edits, kept while the app is open so leaving this page doesn't lose them. */
let unsaved: { savedId: string | null; draft: Draft } | null = null;

const EXAMPLE = toDraft(SAMPLE_RULESET);
const today = () => dayOf(new Date());

export default function CriteriaScreen() {
  const theme = useTheme();
  /** The newest saved criteria: undefined while loading, null when there are none. */
  const [saved, setSaved] = useState<StoredRuleset | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  /** Starting over replaces the whole draft, so the editor closes any open row. */
  const [draftId, setDraftId] = useState(0);
  const [checked, setChecked] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    store.load().then(
      (data) => {
        // Edits start tomorrow, so tomorrow's criteria are the newest.
        const newest = rulesetForDate(data, addDays(today(), 1)) ?? null;
        const savedId = newest?.id ?? null;
        setSaved(newest);
        setDraft(
          unsaved?.savedId === savedId ? unsaved.draft : newest ? toDraft(newest) : EXAMPLE,
        );
      },
      (error: unknown) => setFailure(messageFor(error)),
    );
  }, []);

  if (saved === undefined) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Your criteria' }} />
        <Body>{failure ?? 'Opening your criteria…'}</Body>
      </Screen>
    );
  }

  const showingExample = saved === null && sameCriteria(draft, EXAMPLE);
  const original = saved === null ? null : toDraft(saved);
  const changed = original === null || !sameCriteria(draft, original);
  const errors = checked ? validateRuleset(toRuleset(draft)) : [];

  function edit(next: Draft) {
    unsaved = { savedId: saved?.id ?? null, draft: next };
    setDraft(next);
    setMessage(null);
    setFailure(null);
  }

  function startFrom(next: Draft) {
    edit(next);
    setChecked(false);
    setDraftId(draftId + 1);
  }

  async function save() {
    setMessage(null);
    setFailure(null);
    const ruleset = toRuleset(draft);
    if (validateRuleset(ruleset).length > 0) {
      setChecked(true);
      return;
    }
    setBusy(true);
    try {
      const result = await store.saveRuleset(ruleset);
      unsaved = null;
      setSaved(result);
      setDraft(toDraft(result));
      setDraftId(draftId + 1);
      setChecked(false);
      setMessage(
        result.startsOn > today()
          ? `Saved. These start tomorrow, ${mediumDate(result.startsOn)}. Days before then keep the criteria they had.`
          : 'Saved. These start today.',
      );
    } catch (error) {
      setFailure(messageFor(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Your criteria' }} />

      <View style={styles.intro}>
        <Heading>What a good day means to you</Heading>
        <Body muted>{introFor(saved, showingExample)}</Body>
        {/* Offered only while there are no edits to lose. */}
        {showingExample && (
          <Button
            kind="secondary"
            label="Clear the example"
            onPress={() => startFrom(EMPTY_DRAFT)}
          />
        )}
        {saved === null && draft.items.length === 0 && (
          <Button kind="secondary" label="Use the example" onPress={() => startFrom(EXAMPLE)} />
        )}
      </View>

      <CriteriaEditor key={draftId} draft={draft} onChange={edit} />

      <View aria-live="polite" style={styles.save}>
        {errors.length > 0 && (
          <View style={[styles.errors, { borderColor: theme.problem }]}>
            <Body>Before these can be saved:</Body>
            {errors.map((error) => (
              <Body key={error}>{error}</Body>
            ))}
          </View>
        )}
        {failure !== null && <Body>{failure}</Body>}
        {message !== null && <Body>{message}</Body>}
        {changed && (
          <>
            {saved !== null && (
              <Body muted>
                Changes start tomorrow. Today and earlier days keep the criteria they have.
              </Body>
            )}
            <Button
              label={saved === null ? 'Save criteria' : 'Save changes'}
              disabled={busy}
              onPress={save}
            />
            {original !== null && (
              <Button
                kind="secondary"
                label="Discard changes"
                disabled={busy}
                onPress={() => {
                  startFrom(original);
                  unsaved = null;
                }}
              />
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

function introFor(saved: StoredRuleset | null, showingExample: boolean): string {
  if (showingExample) {
    return 'Here is an example to start from. Tap anything to change it, or clear it and write your own.';
  }
  if (saved === null) {
    return 'Choose what to log each day, then write the rules that make a day Bad, Good or Great.';
  }
  return saved.startsOn > today()
    ? `These start tomorrow, ${mediumDate(saved.startsOn)}. Tap anything to change it.`
    : `In use since ${mediumDate(saved.startsOn)}. Tap anything to change it.`;
}

function messageFor(error: unknown): string {
  if (error instanceof StorageError) return error.message;
  console.error(error);
  return "That didn't work. Try again.";
}

const styles = StyleSheet.create({
  intro: { gap: 12, marginBottom: 20 },
  save: { gap: 12 },
  errors: { gap: 8, padding: 16, borderWidth: 1, borderRadius: 12 },
});
