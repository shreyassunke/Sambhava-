import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { parseNumber } from '@/criteria/draft';
import { SKIPPED, type Answer, type Item } from '@/scoring/scoring';
import { Choice } from '@/ui/choice';
import { Option } from '@/ui/option';
import { TextField } from '@/ui/text-field';
import { useTheme } from '@/ui/theme';

interface Props {
  item: Item;
  /** Undefined when not answered yet. */
  answer: Answer | undefined;
  onAnswer: (answer: Answer | undefined) => void;
}

export function Question({ item, answer, onAnswer }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.question}>
      <Text style={[styles.label, { color: theme.text }]}>
        {item.label}
        {item.kind === 'number' && item.unit !== undefined && (
          <Text style={[styles.unit, { color: theme.textMuted }]}> ({item.unit})</Text>
        )}
      </Text>
      {item.kind === 'yesno' ? (
        <Choice
          label={item.label}
          hideLabel
          options={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'No' },
            { value: SKIPPED, label: 'Skip' },
          ]}
          value={
            answer === true
              ? 'yes'
              : answer === false
                ? 'no'
                : answer === SKIPPED
                  ? SKIPPED
                  : undefined
          }
          onChange={(choice) => onAnswer(choice === SKIPPED ? SKIPPED : choice === 'yes')}
        />
      ) : (
        <NumberAnswer item={item} answer={answer} onAnswer={onAnswer} />
      )}
    </View>
  );
}

function NumberAnswer({ item, answer, onAnswer }: Props) {
  const theme = useTheme();
  const [typed, setTyped] = useState('');
  const typedNumber = parseNumber(typed);
  const unclear = answer === undefined && typed.trim() !== '' && Number.isNaN(typedNumber);
  // Keep the text as typed ("7." on the way to "7.5") while it matches the saved answer.
  const text =
    unclear || typedNumber === answer ? typed : typeof answer === 'number' ? String(answer) : '';

  function type(next: string) {
    setTyped(next);
    const number = parseNumber(next);
    onAnswer(Number.isNaN(number) ? undefined : number);
  }

  const name = item.unit === undefined ? item.label : `${item.label}, ${item.unit}`;
  return (
    <>
      <View style={styles.numberRow}>
        <View style={styles.numberField}>
          <TextField
            label={name}
            hideLabel
            value={text}
            onChange={type}
            inputMode="decimal"
            maxLength={10}
          />
        </View>
        <Option
          role="checkbox"
          label="Skip"
          accessibleLabel={`Skip ${item.label}`}
          selected={answer === SKIPPED}
          onPress={() => {
            setTyped('');
            onAnswer(answer === SKIPPED ? undefined : SKIPPED);
          }}
        />
      </View>
      {unclear && (
        <Text style={[styles.hint, { color: theme.problem }]}>Use a number, such as 7.5.</Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  question: { gap: 8 },
  label: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  unit: { fontWeight: '400' },
  numberRow: { flexDirection: 'row', gap: 8 },
  numberField: { width: 140 },
  hint: { fontSize: 14, lineHeight: 20 },
});
