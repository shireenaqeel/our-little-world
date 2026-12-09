import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { MILESTONE_KINDS, useMilestones } from '@/features/memories/api';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

/** The relationship timeline: milestones, oldest first. */
export default function TimelineScreen() {
  const { colors, spacing, radii } = useTheme();
  const milestones = useMilestones();

  return (
    <Screen edges={['bottom']}>
      <Text tone="muted">Firsts, anniversaries and big moments, in the order they happened.</Text>
      <Button
        label="Add a milestone"
        icon={<Ionicons name="add" size={18} color={colors.onPrimary} />}
        onPress={() => router.push('/memory/milestone')}
      />
      {milestones.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : milestones.isError ? (
        <ErrorState onRetry={() => milestones.refetch()} />
      ) : milestones.data.length === 0 ? (
        <EmptyState
          icon="git-commit-outline"
          title="Your timeline starts here"
          message="Add the day you met, your first date, or anything worth remembering."
        />
      ) : (
        <View>
          {milestones.data.map((ms, i) => {
            const kind = MILESTONE_KINDS.find((k) => k.id === ms.kind)!;
            const last = i === milestones.data.length - 1;
            return (
              <Pressable
                key={ms.id}
                accessibilityRole="button"
                accessibilityLabel={`${ms.title}, ${formatDate(ms.occurred_on)}, ${kind.label}. Edit`}
                onPress={() =>
                  router.push({ pathname: '/memory/milestone', params: { id: ms.id } })
                }
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  gap: spacing.md,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <View style={{ alignItems: 'center', width: 36 }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: colors.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons
                      name={kind.icon as React.ComponentProps<typeof Ionicons>['name']}
                      size={18}
                      color={colors.onPrimary}
                    />
                  </View>
                  {!last ? (
                    <View style={{ flex: 1, width: 2, backgroundColor: colors.border }} />
                  ) : null}
                </View>
                <View
                  style={{
                    flex: 1,
                    paddingBottom: spacing.lg,
                    gap: 2,
                  }}
                >
                  <Text variant="caption" tone="primary" strong>
                    {formatDate(ms.occurred_on)}
                  </Text>
                  <View
                    style={{
                      padding: spacing.md,
                      borderRadius: radii.lg,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      gap: 2,
                    }}
                  >
                    <Text strong>{ms.title}</Text>
                    {ms.description ? (
                      <Text variant="small" tone="muted">
                        {ms.description}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
