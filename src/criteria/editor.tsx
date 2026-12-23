import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MAX_ITEMS, MAX_RULES, MIN_RULES, type Level } from '@/scoring/scoring';
import { Button } from '@/ui/button';
import { Body, Heading } from '@/ui/screen';

import {
  addItem,
  addRule,
  countRulesAbout,
  removeItem,
  removeRule,
  updateItem,
  updateRule,
  type Draft,
} from './draft';
import { ItemRow } from './item-row';
import { RuleRow } from './rule-row';

const LEVELS: { level: Level; title: string; help: string }[] = [
  { level: 'bad', title: 'Bad', help: 'A day is Bad when more than half of these are true.' },
  { level: 'good', title: 'Good', help: 'A day is Good when more than half of these are true.' },
  {
    level: 'great',
    title: 'Great',
    help: 'A Good day becomes Great when more than half of these are true too.',
  },
];

interface Props {
  draft: Draft;
  onChange: (draft: Draft) => void;
}

export function CriteriaEditor({ draft, onChange }: Props) {
  /** The one row being edited. */
  const [openRow, setOpenRow] = useState<string | null>(null);
  const toggle = (row: string) => setOpenRow(openRow === row ? null : row);

  function addNewItem() {
    // Includes the time, so an id is never reused for something else later on.
    const id = `item-${Date.now().toString(36)}`;
    onChange(addItem(draft, id));
    setOpenRow(id);
  }

  function addNewRule(level: Level) {
    const key = `${level}-new-${Date.now().toString(36)}`;
    onChange(addRule(draft, level, key));
    setOpenRow(key);
  }

  return (
    <>
      <View style={styles.section}>
        <Heading>What you log</Heading>
        <Body muted>
          Up to {MAX_ITEMS} things you answer each day. You have {draft.items.length}.
        </Body>
        {draft.items.map((item, i) => (
          <ItemRow
            key={item.id}
            item={item}
            position={i + 1}
            ruleCount={countRulesAbout(draft, item.id)}
            open={openRow === item.id}
            onToggle={() => toggle(item.id)}
            onChange={(change) => onChange(updateItem(draft, item.id, change))}
            onRemove={() => onChange(removeItem(draft, item.id))}
          />
        ))}
        {draft.items.length < MAX_ITEMS && (
          <Button kind="secondary" label="Add something to log" onPress={addNewItem} />
        )}
      </View>

      {LEVELS.map(({ level, title, help }) => (
        <View key={level} style={styles.section}>
          <Heading>{title}</Heading>
          <Body muted>
            {help} Use {MIN_RULES} to {MAX_RULES} rules. You have {draft.rules[level].length}.
          </Body>
          {draft.rules[level].map((rule, i) => (
            <RuleRow
              key={rule.key}
              rule={rule}
              position={i + 1}
              items={draft.items}
              canBeDealbreaker={level === 'bad'}
              open={openRow === rule.key}
              onToggle={() => toggle(rule.key)}
              onChange={(change) => onChange(updateRule(draft, level, rule.key, change))}
              onRemove={() => onChange(removeRule(draft, level, rule.key))}
            />
          ))}
          {draft.rules[level].length < MAX_RULES && draft.items.length > 0 && (
            <Button
              kind="secondary"
              label={`Add a ${title} rule`}
              onPress={() => addNewRule(level)}
            />
          )}
        </View>
      ))}

      <View style={styles.section}>
        <Heading>Avg</Heading>
        <Body muted>
          Every other day is Avg, including days when both Bad and Good reach more than half. Avg has
          no rules of its own.
        </Body>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginBottom: 20 },
});
