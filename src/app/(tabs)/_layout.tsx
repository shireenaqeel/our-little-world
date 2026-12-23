import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWidgetSync } from '@/features/widget/use-widget-sync';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const tabs: { name: string; title: string; icon: IconName; iconFocused: IconName }[] = [
  { name: 'index', title: 'Home', icon: 'home-outline', iconFocused: 'home' },
  { name: 'memories', title: 'Memories', icon: 'images-outline', iconFocused: 'images' },
  { name: 'plans', title: 'Plans', icon: 'calendar-outline', iconFocused: 'calendar' },
  { name: 'discover', title: 'Discover', icon: 'compass-outline', iconFocused: 'compass' },
  { name: 'us', title: 'Us', icon: 'people-outline', iconFocused: 'people' },
];

export default function TabsLayout() {
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  useWidgetSync();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 72 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarLabelStyle: { fontFamily: FONT.label, fontSize: 12, lineHeight: 18 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarAccessibilityLabel: t.title,
            tabBarIcon: ({ color, focused }) => (
              <View
                style={{
                  width: 52,
                  height: 30,
                  borderRadius: radii.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: focused ? colors.primary : 'transparent',
                }}
              >
                <Ionicons
                  name={focused ? t.iconFocused : t.icon}
                  color={focused ? colors.onPrimary : String(color)}
                  size={21}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
