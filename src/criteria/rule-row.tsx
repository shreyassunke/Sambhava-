import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/ui/button';
import { Choice } from '@/ui/choice';
import { TextField } from '@/ui/text-field';
import { useTheme } from '@/ui/theme';

import {
  describeRule,
  toCondition,
  type Comparison,
  type DraftItem,
  type DraftRule,
} from './draft';
import { ExpandableRow } from './expandable-row';

const COMPARISONS: Record<DraftItem['kind'], { value: Comparison; label: string }[]> = {
  yesno: [
    { value: 'yes', label: 'Yes' },
    { value: 'no', label: 'No' },
  ],
  number: [
    { value: 'below', label: 'Under' },
    { value: 'atMost', label: 'At most' },
    { value: 'atLeast', label: 'At least' },
    { value: 'between', label: 'In a range' },
  ],
};

interface Props {
  rule: DraftRule;
  position: number;
  items: DraftItem[];
  canBeDealbreaker: boolean;
  open: boolean;
  onToggle: () => void;
  onChange: (change: Partial<Omit<DraftRule, 'key'>>) => void;
  onRemove: () => void;
}

export function RuleRow({
  rule,
  position,
  items,
  canBeDealbreaker,
  open,
  onToggle,
  onChange,
  onRemove,
}: Props) {
  const theme = useTheme();
  const item = items.find(({ id }) => id === rule.itemId);
  const unit = item?.unit.trim() ? ` (${item.unit.trim()})` : '';
  const range = rule.comparison === 'between';
  return (
    <ExpandableRow
      title={`${position}. ${describeRule(item, toCondition(rule))}`}
      detail={rule.dealbreaker ? 'Dealbreaker' : undefined}
      open={open}
      onToggle={onToggle}>
      <Choice
        label="About"
        options={items.map(({ id, label }) => ({ value: id, label: label.trim() || 'New thing' }))}
        value={rule.itemId}
        onChange={(itemId) => onChange({ itemId })}
      />
      {item && (
        <Choice
          label="Counts when the answer is"
          options={COMPARISONS[item.kind]}
          value={rule.comparison}
          onChange={(comparison) => onChange({ comparison })}
        />
      )}
      {item?.kind === 'number' && (
        <View style={styles.numbers}>
          <View style={styles.number}>
            <TextField
              label={range ? `At least${unit}` : `Number${unit}`}
              value={rule.value}
              onChange={(value) => onChange({ value })}
              inputMode="decimal"
              maxLength={10}
            />
          </View>
          {range && (
            <View style={styles.number}>
              <TextField
                label={`And under${unit}`}
                value={rule.max}
                onChange={(max) => onChange({ max })}
                inputMode="decimal"
                maxLength={10}
              />
            </View>
          )}
        </View>
      )}
      {canBeDealbreaker && (
        <View style={styles.dealbreaker}>
          <View style={styles.dealbreakerText}>
            <Text style={[styles.label, { color: theme.text }]}>Dealbreaker</Text>
            <Text style={[styles.hint, { color: theme.textMuted }]}>
              When this happens, the day is Bad whatever else happened.
            </Text>
          </View>
          <Switch
            aria-label="Dealbreaker"
            value={rule.dealbreaker}
            onValueChange={(dealbreaker) => onChange({ dealbreaker })}
            trackColor={{ true: theme.accent, false: theme.border }}
          />
        </View>
      )}
      <Button kind="secondary" label="Remove rule" onPress={onRemove} />
    </ExpandableRow>
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  number: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  dealbreaker: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dealbreakerText: { flex: 1, gap: 2 },
  label: { fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 14, lineHeight: 20 },
});
