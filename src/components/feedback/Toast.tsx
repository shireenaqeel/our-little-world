import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

type ToastTone = 'success' | 'error' | 'info';
type ToastState = {
  message: string | null;
  tone: ToastTone;
  id: number;
  show: (message: string, tone?: ToastTone) => void;
  hide: () => void;
};

export const useToast = create<ToastState>()((set) => ({
  message: null,
  tone: 'info',
  id: 0,
  show: (message, tone = 'info') => set((s) => ({ message, tone, id: s.id + 1 })),
  hide: () => set({ message: null }),
}));

export function ToastHost() {
  const { message, tone, id, hide } = useToast();
  const { colors, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hide, 3500);
    return () => clearTimeout(timer);
  }, [message, id, hide]);

  if (!message) return null;

  const bg = tone === 'error' ? colors.danger : tone === 'success' ? colors.success : colors.text;
  const fg = tone === 'error' ? colors.onDanger : colors.background;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: spacing.lg,
        right: spacing.lg,
        bottom: insets.bottom + spacing.xxl,
        alignItems: 'center',
      }}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          backgroundColor: bg,
          borderRadius: radii.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          maxWidth: 480,
        }}
      >
        <Text strong style={{ color: fg }}>
          {message}
        </Text>
      </View>
    </View>
  );
}
