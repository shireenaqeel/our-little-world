import { View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { useUserId } from '@/features/auth/auth-store';
import { useMyWorkspace } from '@/features/workspace/api';
import { useTheme } from '@/theme/ThemeProvider';

/** The two of you, "You" first. */
export function usePeople() {
  const me = useUserId();
  const members = useMyWorkspace().data?.members ?? [];
  const sorted = [...members].sort((a, b) => (a.userId === me ? -1 : b.userId === me ? 1 : 0));
  return sorted.map((m) => ({
    id: m.userId,
    name: m.displayName,
    label: m.userId === me ? 'You' : m.displayName,
    isMe: m.userId === me,
  }));
}

export function usePersonName() {
  const people = usePeople();
  return (id: string | null | undefined) => people.find((p) => p.id === id)?.label ?? 'Someone';
}

type Props = {
  value: string | null;
  onChange: (id: string | null) => void;
  /** Adds an "Both of you" option that maps to null. */
  allowBoth?: boolean;
};

export function PersonSwitch({ value, onChange, allowBoth }: Props) {
  const { spacing } = useTheme();
  const people = usePeople();
  return (
    <View
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}
      accessibilityRole="radiogroup"
    >
      {allowBoth ? (
        <Chip label="Both of you" selected={value === null} onPress={() => onChange(null)} />
      ) : null}
      {people.map((p) => (
        <Chip key={p.id} label={p.label} selected={value === p.id} onPress={() => onChange(p.id)} />
      ))}
    </View>
  );
}
