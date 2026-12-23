import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Text } from '@/components/ui/Text';
import { useSendNote } from '@/features/notes/api';
import { usePlaces } from '@/features/places/api';
import { PLACES, serviceName, type PlaceKind } from '@/features/places/links';
import { useTheme } from '@/theme/ThemeProvider';

// One "hop on" ping per place every ten minutes, so tapping twice doesn't buzz twice.
const lastPing = new Map<PlaceKind, number>();
const PING_GAP = 10 * 60_000;

/** True (and starts the gap) if it's been long enough since the last ping for this place. */
function takePing(kind: PlaceKind) {
  const now = Date.now();
  if (now - (lastPing.get(kind) ?? 0) < PING_GAP) return false;
  lastPing.set(kind, now);
  return true;
}

/** The three places you meet online. Tapping one opens it and pings your partner. */
export function OurPlaces({ partner }: { partner: string }) {
  const { colors, spacing, radii } = useTheme();
  const places = usePlaces();
  const sendNote = useSendNote();
  const toast = useToast((s) => s.show);

  const open = async (kind: PlaceKind) => {
    const link = places.data?.[kind];
    if (!link) {
      router.push({ pathname: '/places', params: { kind } });
      return;
    }
    const info = PLACES.find((p) => p.kind === kind)!;
    try {
      await Linking.openURL(link.url);
    } catch {
      toast('That link wouldn’t open. Check it in Our places.', 'error');
      return;
    }
    if (!takePing(kind)) return;
    sendNote.mutate(
      { body: info.ping },
      {
        onSuccess: () => toast(`Let ${partner} know you’re there`, 'success'),
        onError: () => lastPing.delete(kind),
      },
    );
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {PLACES.map((p) => {
          const link = places.data?.[p.kind];
          return (
            <Pressable
              key={p.kind}
              accessibilityRole="button"
              accessibilityLabel={
                link
                  ? `${p.action} on ${serviceName(link.url)}. Lets ${partner} know.`
                  : `Add ${p.title.toLowerCase()} link`
              }
              onPress={() => open(p.kind)}
              onLongPress={() => router.push({ pathname: '/places', params: { kind: p.kind } })}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 92,
                padding: spacing.sm,
                borderRadius: radii.lg,
                borderWidth: link ? 0 : 1.5,
                borderStyle: link ? 'solid' : 'dashed',
                borderColor: colors.border,
                backgroundColor: link ? colors.surfaceAlt : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Ionicons name={p.icon} size={26} color={colors.primary} />
              <Text variant="small" strong style={{ textAlign: 'center' }}>
                {p.title}
              </Text>
              <Text variant="small" tone="muted" numberOfLines={1}>
                {link ? serviceName(link.url) : '+ Add link'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text
        variant="small"
        tone="muted"
        accessibilityRole="link"
        onPress={() => router.push('/places')}
      >
        Tap to join and let {partner} know · Edit links ›
      </Text>
    </View>
  );
}
