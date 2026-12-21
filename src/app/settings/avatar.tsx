import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { LiveAvatar } from '@/components/avatar/LiveAvatar';
import { ShadedAvatar } from '@/components/avatar/ShadedAvatar';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { pronounsSchema, useSaveAvatar } from '@/features/avatar/api';
import {
  AVATAR_OPTIONS,
  AVATAR_PARTS,
  COLOUR_PARTS,
  PART_LABELS,
  randomLook,
  resolveLook,
  type AvatarLook,
  type AvatarPart,
} from '@/features/avatar/look';
import { useMyProfile } from '@/features/profile/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

// Parts shown as a whole figure rather than a head close-up.
const FULL_BODY: ReadonlySet<AvatarPart> = new Set(['top', 'topColor']);

const optionLabel = (part: AvatarPart, value: string) =>
  COLOUR_PARTS.has(part) ? `${PART_LABELS[part]} ${value}` : value === 'none' ? 'None' : value;

export default function AvatarStudioScreen() {
  const { data: profile } = useMyProfile();
  if (!profile) return null;
  return (
    <Studio
      name={profile.display_name || 'You'}
      initialLook={resolveLook(profile.avatar_look, profile.id)}
      initialPronouns={profile.pronouns ?? ''}
    />
  );
}

function Studio({
  name,
  initialLook,
  initialPronouns,
}: {
  name: string;
  initialLook: AvatarLook;
  initialPronouns: string;
}) {
  const { colors, spacing, radii, a11y } = useTheme();
  const toast = useToast((s) => s.show);
  const saver = useSaveAvatar();
  const [look, setLook] = useState(initialLook);
  const [part, setPart] = useState<AvatarPart>('hair');
  const [pronouns, setPronouns] = useState(initialPronouns);
  const [error, setError] = useState<string | null>(null);

  const choose = (value: string) => setLook((l) => ({ ...l, [part]: value }) as AvatarLook);

  const onSave = async () => {
    setError(null);
    const parsed = pronounsSchema.safeParse(pronouns);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check your pronouns.');
    try {
      await saver.save(look, parsed.data);
      toast('Avatar saved.', 'success');
      router.back();
    } catch (e) {
      setError(friendlyError(e));
    }
  };

  return (
    <Screen edges={['bottom']}>
      <View
        style={{
          backgroundColor: '#ff7a5c',
          borderRadius: radii.xl,
          height: 280,
          alignItems: 'center',
          justifyContent: 'flex-end',
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            bottom: 18,
            width: 220,
            height: 220,
            borderRadius: 110,
            backgroundColor: '#ffd6e3',
          }}
        />
        {/* Its own layer: on the web the positioned backdrop would otherwise paint over it. */}
        <View style={{ zIndex: 1 }}>
          <LiveAvatar look={look} size={250} accessibilityLabel={`${name}'s avatar preview`} />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm }}
        accessibilityRole="tablist"
      >
        {AVATAR_PARTS.map((p) => {
          const selected = p === part;
          return (
            <Pressable
              key={p}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setPart(p)}
              style={{
                minHeight: 40,
                justifyContent: 'center',
                paddingHorizontal: spacing.lg,
                borderRadius: radii.pill,
                backgroundColor: selected ? colors.text : colors.surfaceAlt,
              }}
            >
              <Text
                variant="small"
                strong
                style={{ color: selected ? colors.background : colors.text }}
              >
                {PART_LABELS[p]}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}
        accessibilityRole="radiogroup"
        accessibilityLabel={PART_LABELS[part]}
      >
        {(AVATAR_OPTIONS[part] as readonly string[]).map((value) => {
          const selected = look[part] === value;
          const colour = COLOUR_PARTS.has(part);
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={optionLabel(part, value)}
              onPress={() => choose(value)}
              style={{
                width: 76,
                height: 76,
                minWidth: a11y.minTouchSize,
                borderRadius: colour ? 38 : radii.lg,
                borderWidth: 3,
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: colour ? value : '#fff7ef',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {colour ? null : (
                <ShadedAvatar
                  look={{ ...look, [part]: value } as AvatarLook}
                  size={FULL_BODY.has(part) ? 70 : 64}
                  framing={FULL_BODY.has(part) ? 'full' : 'head'}
                  detail="preview"
                />
              )}
            </Pressable>
          );
        })}
      </View>

      <Card style={{ gap: spacing.md }}>
        <TextField
          label="Pronouns (optional)"
          value={pronouns}
          onChangeText={setPronouns}
          placeholder="she/her, he/him, they/them…"
          maxLength={24}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text variant="small" tone="muted">
          Your partner sees your avatar, name and pronouns. No one else can.
        </Text>
      </Card>

      {error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Button
          label="Surprise me"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => setLook(randomLook())}
        />
        <Button label="Save" style={{ flex: 1 }} onPress={onSave} loading={saver.isPending} />
      </View>
    </Screen>
  );
}
