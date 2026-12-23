import type { Tag } from '@/scoring/scoring';
import { Button } from '@/ui/button';
import { Choice } from '@/ui/choice';
import { TextField } from '@/ui/text-field';

import type { DraftItem } from './draft';
import { ExpandableRow } from './expandable-row';

const TAGS: { value: Tag; label: string }[] = [
  { value: 'mind', label: 'Mind' },
  { value: 'body', label: 'Body' },
  { value: 'soul', label: 'Soul' },
];

const KINDS: { value: DraftItem['kind']; label: string }[] = [
  { value: 'yesno', label: 'Yes or no' },
  { value: 'number', label: 'A number' },
];

interface Props {
  item: DraftItem;
  position: number;
  ruleCount: number;
  open: boolean;
  onToggle: () => void;
  onChange: (change: Partial<Omit<DraftItem, 'id'>>) => void;
  onRemove: () => void;
}

export function ItemRow({ item, position, ruleCount, open, onToggle, onChange, onRemove }: Props) {
  const tag = TAGS.find(({ value }) => value === item.tag)?.label;
  const unit = item.unit.trim();
  const kind = item.kind === 'yesno' ? 'yes or no' : unit === '' ? 'number' : `number of ${unit}`;
  return (
    <ExpandableRow
      title={`${position}. ${item.label.trim() || 'New thing'}`}
      detail={`${tag}, ${kind}`}
      open={open}
      onToggle={onToggle}>
      <TextField
        label="Name"
        value={item.label}
        onChange={(label) => onChange({ label })}
        placeholder="Such as Read a book"
        maxLength={40}
        autoFocus={item.label === ''}
      />
      <Choice
        label="Part of life"
        options={TAGS}
        value={item.tag}
        onChange={(next) => onChange({ tag: next })}
      />
      <Choice
        label="Answer"
        options={KINDS}
        value={item.kind}
        onChange={(next) => onChange({ kind: next })}
      />
      {item.kind === 'number' && (
        <TextField
          label="Unit (optional)"
          value={item.unit}
          onChange={(next) => onChange({ unit: next })}
          placeholder="Such as hours or pages"
          maxLength={20}
        />
      )}
      <Button
        kind="secondary"
        label={
          ruleCount === 0
            ? 'Remove'
            : `Remove, with its ${ruleCount} ${ruleCount === 1 ? 'rule' : 'rules'}`
        }
        onPress={onRemove}
      />
    </ExpandableRow>
  );
}
