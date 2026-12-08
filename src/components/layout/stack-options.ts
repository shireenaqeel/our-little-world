import { useTheme } from '@/theme/ThemeProvider';

/** Header styling shared by every stack of detail screens. */
export function useStackScreenOptions() {
  const { colors, fonts } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.primary,
    headerTitleStyle: { fontFamily: fonts.bodyStrong, color: colors.text },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
    contentStyle: { backgroundColor: colors.background },
  };
}
