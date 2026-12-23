import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { DayResultView } from '@/check-in/day-result';
import { resultName } from '@/check-in/explain';
import { Question } from '@/check-in/question';
import {
  addDays,
  DAY_START_HOUR,
  dayOf,
  ENGINE_VERSION,
  rateDay,
  type Answer,
  type Answers,
  type DateString,
} from '@/scoring/scoring';
import { rulesetForLogging, store, StorageError, type SavedData } from '@/storage';
import { Button } from '@/ui/button';
import { Choice } from '@/ui/choice';
import { longDay } from '@/ui/dates';
import { Body, Heading, Screen } from '@/ui/screen';

type Which = 'today' | 'yesterday';

export default function TodayScreen() {
  const router = useRouter();
  const scroll = useRef<ScrollViewInstance>(null);
  /** Lets a reload notice answers that are newer than what it read. */
  const saves = useRef({ started: 0, finished: 0, failed: false });
  const [now, setNow] = useState(() => new Date());
  const [data, setData] = useState<SavedData | null>(null);
  const [which, setWhich] = useState<Which>('today');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failedSave, setFailedSave] = useState<{
    date: DateString;
    answers: Answers;
    message: string;
  } | null>(null);

  /** Picks up a new day, new criteria, an import, or answers given in another tab. */
  const refresh = useCallback(async () => {
    const { started } = saves.current;
    try {
      const loaded = await store.load();
      const { started: startedNow, finished, failed } = saves.current;
      // Answers given since then, or not saved yet, are newer than what was read.
      if (startedNow !== started || startedNow !== finished || failed) return;
      setNow(new Date());
      setData(loaded);
      setLoadError(null);
    } catch (error) {
      setLoadError(messageFor(error));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  if (loadError !== null) {
    return (
      <Screen>
        <Body>{loadError}</Body>
        <Button kind="secondary" label="Go to Your data" onPress={() => router.push('/data')} />
      </Screen>
    );
  }
  if (data === null) {
    return (
      <Screen>
        <Body muted>Opening your day…</Body>
      </Screen>
    );
  }

  const today = dayOf(now);
  const date = which === 'today' ? today : addDays(today, -1);
  const ruleset = rulesetForLogging(data, date);

  if (ruleset === undefined) {
    return (
      <Screen>
        <Heading>What does a good day mean to you?</Heading>
        <Body muted>
          Choose what to log and the rules for each kind of day. There is an example to start from.
        </Body>
        <Button label="Set up your criteria" onPress={() => router.push('/criteria')} />
      </Screen>
    );
  }

  const rulesetId = ruleset.id;
  const answers = data.days[date]?.answers ?? {};
  const result = rateDay(ruleset, answers);

  async function save(day: DateString, next: Answers) {
    saves.current.started++;
    try {
      await store.saveDay(day, next);
      if (failedSave === null || failedSave.date === day) {
        saves.current.failed = false;
        setFailedSave(null);
      }
    } catch (error) {
      saves.current.failed = true;
      setFailedSave({ date: day, answers: next, message: messageFor(error) });
    } finally {
      saves.current.finished++;
    }
  }

  function answer(itemId: string, value: Answer | undefined) {
    const { [itemId]: _previous, ...others } = answers;
    const next = value === undefined ? others : { ...others, [itemId]: value };
    // Show the answer at once. If saving fails it stays on screen, with a way to try again.
    const day = { date, answers: next, rulesetId, engineVersion: ENGINE_VERSION };
    setData((current) => current && { ...current, days: { ...current.days, [date]: day } });
    void save(date, next);
  }

  const left = result.status === 'incomplete' ? result.missingItemIds.length : 0;
  const footer = (
    <>
      <View aria-live="polite" style={styles.status}>
        {result.status === 'incomplete' ? (
          <Body muted>{left} left to answer</Body>
        ) : (
          <Heading>{resultName(result)}</Heading>
        )}
      </View>
      {result.status !== 'incomplete' && (
        <Button
          kind="secondary"
          label="See why"
          onPress={() => scroll.current?.scrollToEnd({ animated: true })}
        />
      )}
    </>
  );

  return (
    <Screen footer={footer} scrollRef={scroll}>
      <Choice<Which>
        label="Day"
        hideLabel
        options={[
          { value: 'today', label: 'Today' },
          { value: 'yesterday', label: 'Yesterday' },
        ]}
        value={which}
        onChange={setWhich}
      />
      <View style={styles.day}>
        <Heading>{longDay(date)}</Heading>
        <Body muted>
          {which === 'today' && now.getHours() < DAY_START_HOUR
            ? `A new day starts at ${DAY_START_HOUR} a.m. Answers save as you go.`
            : 'Answers save as you go.'}
        </Body>
      </View>

      {failedSave !== null && (
        <View role="alert" style={styles.day}>
          <Body>
            {failedSave.message} Your latest answers for {longDay(failedSave.date)} are only on this
            screen.
          </Body>
          <Button
            kind="secondary"
            label="Save again"
            onPress={() => void save(failedSave.date, failedSave.answers)}
          />
        </View>
      )}

      {ruleset.items.map((item) => (
        <Question
          key={`${date} ${item.id}`}
          item={item}
          answer={answers[item.id]}
          onAnswer={(value) => answer(item.id, value)}
        />
      ))}

      {result.status !== 'incomplete' && (
        <View style={styles.result}>
          <DayResultView result={result} ruleset={ruleset} />
        </View>
      )}
    </Screen>
  );
}

function messageFor(error: unknown): string {
  if (error instanceof StorageError) return error.message;
  console.error(error);
  return "That didn't work.";
}

const styles = StyleSheet.create({
  day: { gap: 4 },
  status: { flex: 1 },
  result: { marginTop: 16 },
});
