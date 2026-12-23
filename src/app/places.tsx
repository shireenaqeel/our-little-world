import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { useStackScreenOptions } from '@/components/layout/stack-options';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { usePlaces, useRemovePlace, useSavePlace, type CoupleLink } from '@/features/places/api';
import { PLACES, cleanLink, serviceName, type PlaceKind } from '@/features/places/links';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function PlacesScreen() {
  const options = useStackScreenOptions();
  const { spacing } = useTheme();
  const { kind: focus } = useLocalSearchParams<{ kind?: PlaceKind }>();
  const places = usePlaces();

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ ...options, headerShown: true, title: 'Our places' }} />
      <Text tone="muted">
        Save the links you always end up hunting for. Either of you can change them, and tapping one
        on Home opens it and lets your partner know you’re there.
      </Text>
      {places.data
        ? PLACES.map((p) => (
            <PlaceEditor
              key={p.kind}
              kind={p.kind}
              existing={places.data[p.kind]}
              autoFocus={focus === p.kind}
            />
          ))
        : null}
      <View style={{ height: spacing.lg }} />
    </Screen>
  );
}

function PlaceEditor({
  kind,
  existing,
  autoFocus,
}: {
  kind: PlaceKind;
  existing?: CoupleLink;
  autoFocus: boolean;
}) {
  const { colors, spacing } = useTheme();
  const info = PLACES.find((p) => p.kind === kind)!;
  const [text, setText] = useState(existing?.url ?? '');
  const [error, setError] = useState<string | undefined>();
  const save = useSavePlace();
  const remove = useRemovePlace();
  const toast = useToast((s) => s.show);
  const cleaned = cleanLink(text);
  const changed = text.trim() !== (existing?.url ?? '');

  const onSave = async () => {
    if (!cleaned) {
      setError('That doesn’t look like a web link (it should start with https://).');
      return;
    }
    setError(undefined);
    try {
      await save.mutateAsync({ kind, url: cleaned, existing });
      setText(cleaned);
      toast(`${info.title} saved · ${serviceName(cleaned)}`, 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const onRemove = async () => {
    if (!existing) return;
    try {
      await remove.mutateAsync(existing.id);
      setText('');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name={info.icon} size={22} color={colors.primary} />
        <Text variant="heading">{info.title}</Text>
      </View>
      <TextField
        label="Link"
        hint={info.hint}
        error={error}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(undefined);
        }}
        placeholder={info.examples}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        autoFocus={autoFocus}
        onSubmitEditing={onSave}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label={existing ? 'Update' : 'Save'}
            disabled={!text.trim() || !changed}
            loading={save.isPending}
            onPress={onSave}
          />
        </View>
        {existing ? (
          <View style={{ flex: 1 }}>
            <Button
              variant="secondary"
              label="Remove"
              loading={remove.isPending}
              onPress={onRemove}
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}
