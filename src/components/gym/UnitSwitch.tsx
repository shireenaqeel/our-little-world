import { View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { useWeightUnit } from '@/features/gym/api';
import { useTheme } from '@/theme/ThemeProvider';

/** kg / lb, saved on your profile. Your partner keeps their own. */
export function UnitSwitch() {
  const { spacing } = useTheme();
  const [unit, setUnit] = useWeightUnit();
  return (
    <View
      style={{ flexDirection: 'row', gap: spacing.xs }}
      accessibilityRole="radiogroup"
      accessibilityLabel="Weight unit"
    >
      <Chip label="kg" selected={unit === 'kg'} onPress={() => setUnit('kg')} />
      <Chip label="lb" selected={unit === 'lb'} onPress={() => setUnit('lb')} />
    </View>
  );
}
