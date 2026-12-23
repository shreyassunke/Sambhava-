import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { describeRule } from '@/criteria/draft';
import { LEVELS, type Level, type RuleOutcome, type Ruleset } from '@/scoring/scoring';
import { Body, Heading } from '@/ui/screen';
import { useTheme } from '@/ui/theme';

import { explainResult, resultName, type FinishedResult } from './explain';

const LEVEL_TITLES: Record<Level, string> = {
  bad: 'Bad rules',
  good: 'Good rules',
  great: 'Great rules',
};

const OUTCOMES: Record<
  RuleOutcome,
  { label: string; icon: ComponentProps<typeof Ionicons>['name'] }
> = {
  met: { label: 'Met', icon: 'checkmark-circle' },
  notMet: { label: 'Not met', icon: 'ellipse-outline' },
  skipped: { label: 'Skipped', icon: 'remove-circle-outline' },
};

/** A finished day's rating, and how each rule turned out. */
export function DayResultView({ result, ruleset }: { result: FinishedResult; ruleset: Ruleset }) {
  const theme = useTheme();
  return (
    <View style={styles.result}>
      <View style={styles.summary}>
        <Heading>{resultName(result)}</Heading>
        <Body>{explainResult(result, ruleset)}</Body>
      </View>
      {LEVELS.map((level) => (
        <View key={level} style={styles.level}>
          <Text role="heading" style={[styles.levelTitle, { color: theme.text }]}>
            {LEVEL_TITLES[level]}
          </Text>
          {ruleset.rules[level].map((rule, i) => {
            const outcome = result.tallies[level].outcomes[i] ?? 'skipped';
            const { label, icon } = OUTCOMES[outcome];
            const item = ruleset.items.find(({ id }) => id === rule.itemId);
            return (
              <View key={i} style={styles.rule}>
                <Ionicons
                  name={icon}
                  size={20}
                  color={outcome === 'met' ? theme.accent : theme.textMuted}
                  aria-hidden
                />
                <Text style={[styles.ruleText, { color: theme.text }]}>
                  {describeRule(item, rule.condition)}
                </Text>
                <Text style={[styles.outcome, { color: theme.textMuted }]}>{label}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  result: { gap: 20 },
  summary: { gap: 6 },
  level: { gap: 8 },
  levelTitle: { fontSize: 16, fontWeight: '600' },
  rule: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  ruleText: { flex: 1, fontSize: 16, lineHeight: 22 },
  outcome: { fontSize: 14, lineHeight: 22 },
});
