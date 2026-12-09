import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** Search box that reports its text after a short pause in typing. */
export function SearchField({
  label,
  onSearch,
  delay = 300,
}: {
  label: string;
  onSearch: (text: string) => void;
  delay?: number;
}) {
  const { colors, radii, spacing, fonts, a11y } = useTheme();
  const [text, setText] = useState('');

  useEffect(() => {
    const t = setTimeout(() => onSearch(text), delay);
    return () => clearTimeout(t);
  }, [text, delay, onSearch]);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        minHeight: a11y.minTouchSize,
        paddingLeft: spacing.md,
        borderRadius: radii.pill,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={setText}
        returnKeyType="search"
        autoCorrect={false}
        maxFontSizeMultiplier={1.6}
        style={{
          flex: 1,
          minHeight: a11y.minTouchSize,
          color: colors.text,
          fontFamily: fonts.body,
          fontSize: 16,
        }}
      />
      {text ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => setText('')}
          style={{
            width: a11y.minTouchSize,
            height: a11y.minTouchSize,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="close-circle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}
