import { Image } from 'expo-image';
import type { ComponentRef, Ref } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import {
  activityLine,
  matchIdeas,
  recapHeadline,
  recapTiles,
  weatherStrip,
  weekLabel,
  type Recap,
} from '@/features/recap/recap';

const INK = '#2B1D3A';
const SOFT = 'rgba(255,255,255,0.72)';

/**
 * The week on one card, sized and coloured to look good as a shared image.
 * Colours are fixed (not the app theme) so the picture looks the same for everyone.
 */
export function RecapCard({
  recap,
  coverUrl,
  me,
  partner,
  ref,
}: {
  recap: Recap;
  coverUrl: string | null;
  me: string;
  partner: string;
  ref?: Ref<ComponentRef<typeof View>>;
}) {
  const tiles = recapTiles(recap, partner).slice(0, 6);
  const matches = matchIdeas(recap).slice(0, 3);
  const myTop = activityLine(recap.top_activity.me);
  const theirTop = activityLine(recap.top_activity.partner);

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{ borderRadius: 28, overflow: 'hidden', backgroundColor: '#f9d9e6' }}
    >
      <Svg
        width="100%"
        height="100%"
        style={{ position: 'absolute' }}
        preserveAspectRatio="none"
        viewBox="0 0 10 10"
      >
        <Defs>
          <LinearGradient id="recapBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#ffd6e7" />
            <Stop offset="0.55" stopColor="#e5d4ff" />
            <Stop offset="1" stopColor="#cfe8ff" />
          </LinearGradient>
        </Defs>
        <Rect width={10} height={10} fill="url(#recapBg)" />
      </Svg>

      <View style={{ padding: 22, gap: 14 }}>
        <View style={{ gap: 2 }}>
          <Text variant="small" strong style={{ color: INK, opacity: 0.7, letterSpacing: 1 }}>
            {`OUR WEEK · ${weekLabel(recap.week).toUpperCase()}`}
          </Text>
          <Text variant="title" style={{ color: INK }}>
            {recapHeadline(recap)}
          </Text>
          <Text style={{ color: INK, opacity: 0.75 }}>
            {me} & {partner}
          </Text>
        </View>

        {coverUrl ? (
          <Image
            source={{ uri: coverUrl }}
            style={{ width: '100%', aspectRatio: 16 / 10, borderRadius: 18 }}
            contentFit="cover"
            accessibilityLabel="A photo from this week"
          />
        ) : null}

        <View style={{ backgroundColor: SOFT, borderRadius: 18, padding: 14, gap: 6 }}>
          <Text variant="small" strong style={{ color: INK }}>
            Your week in weather
          </Text>
          <Text style={{ color: INK }} accessibilityLabel={`Your week's moods`}>
            You {'  '}
            {weatherStrip(recap.moods.me)}
          </Text>
          <Text style={{ color: INK }} accessibilityLabel={`${partner}'s week's moods`}>
            {partner.slice(0, 10)} {'  '}
            {weatherStrip(recap.moods.partner)}
          </Text>
          {myTop || theirTop ? (
            <Text variant="small" style={{ color: INK, opacity: 0.75 }}>
              Mostly:{' '}
              {[myTop && `you ${myTop}`, theirTop && `${partner} ${theirTop}`]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : null}
        </View>

        {tiles.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {tiles.map((t) => (
              <View
                key={t.emoji}
                style={{
                  width: '48%',
                  flexGrow: 1,
                  backgroundColor: SOFT,
                  borderRadius: 18,
                  padding: 12,
                  gap: 2,
                }}
              >
                <Text style={{ fontSize: 26, lineHeight: 32, color: INK }}>
                  {t.emoji}{' '}
                  <Text variant="title" style={{ color: INK }}>
                    {t.value}
                  </Text>
                </Text>
                <Text variant="small" style={{ color: INK, opacity: 0.8 }}>
                  {t.label}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={{ color: INK }}>
            Nothing logged this week, and that’s okay. Some weeks are just for living.
          </Text>
        )}

        {matches.length ? (
          <View style={{ backgroundColor: SOFT, borderRadius: 18, padding: 14, gap: 4 }}>
            <Text variant="small" strong style={{ color: INK }}>
              You both want to…
            </Text>
            {matches.map((m) => (
              <Text key={m.id} style={{ color: INK }}>
                {m.emoji} {m.title}
              </Text>
            ))}
          </View>
        ) : null}

        <Text variant="small" center style={{ color: INK, opacity: 0.55 }}>
          Our Little World
        </Text>
      </View>
    </View>
  );
}
