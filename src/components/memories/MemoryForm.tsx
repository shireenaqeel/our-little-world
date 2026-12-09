import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { MediaPicker } from '@/components/media/MediaPicker';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import {
  cleanTags,
  useAlbums,
  type Memory,
  type MemoryInput,
  type MemoryKind,
  type Visibility,
} from '@/features/memories/api';
import { addDays, toISODate } from '@/lib/dates';
import type { PickedAsset } from '@/lib/media';
import { useTheme } from '@/theme/ThemeProvider';

export type MemoryFormResult = {
  input: MemoryInput;
  addAssets: PickedAsset[];
  removeMediaIds: string[];
};

type MemoryFormProps = {
  initial?: Memory;
  defaultAlbumId?: string;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (result: MemoryFormResult) => void;
};

export function MemoryForm({
  initial,
  defaultAlbumId,
  submitLabel,
  submitting,
  onSubmit,
}: MemoryFormProps) {
  const { spacing } = useTheme();
  const userId = useUserId();
  const albums = useAlbums();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [caption, setCaption] = useState(initial?.caption ?? '');
  const [date, setDate] = useState<string | null>(initial?.happened_on ?? toISODate());
  const [location, setLocation] = useState(initial?.location_name ?? '');
  const [tags, setTags] = useState(initial?.tags.map((t) => t.name).join(', ') ?? '');
  const [kind, setKind] = useState<MemoryKind>(initial?.kind ?? 'moment');
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility ?? 'shared');
  const [albumId, setAlbumId] = useState<string | null>(
    initial ? initial.album_id : (defaultAlbumId ?? null),
  );
  const [picked, setPicked] = useState<PickedAsset[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const isAuthor = !initial || initial.created_by === userId;

  const existing = (initial?.media ?? [])
    .filter((m) => !removed.includes(m.id))
    .map((m) => ({ id: m.id, thumbUrl: m.thumbUrl, kind: m.kind }));

  const submit = () => {
    const hasMedia = existing.length + picked.length > 0;
    if (!title.trim() && !caption.trim() && !hasMedia) {
      setError('Add a title, a few words or a photo.');
      return;
    }
    if (!date) {
      setError('Pick the date it happened.');
      return;
    }
    setError(null);
    onSubmit({
      input: {
        title: title.trim(),
        caption: caption.trim(),
        happened_on: date,
        location_name: location.trim() || null,
        kind,
        visibility,
        album_id: albumId,
        tags: cleanTags(tags),
      },
      addAssets: picked,
      removeMediaIds: removed,
    });
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <MediaPicker
        existing={existing}
        onRemoveExisting={isAuthor ? (id) => setRemoved((r) => [...r, id]) : undefined}
        picked={isAuthor ? picked : []}
        onChange={setPicked}
        max={isAuthor ? 10 : existing.length}
      />
      <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} />
      <TextField
        label="What happened"
        value={caption}
        onChangeText={setCaption}
        multiline
        maxLength={2000}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />
      <DateField label="When" value={date} onChange={setDate} max={addDays(toISODate(), 1)} />
      <TextField
        label="Where (optional)"
        value={location}
        onChangeText={setLocation}
        maxLength={120}
      />
      <TextField
        label="Tags (optional)"
        hint="Separate with commas, like: beach, summer"
        value={tags}
        onChangeText={setTags}
        autoCapitalize="none"
      />

      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Type
        </Text>
        <ChipRow label="Type" wrap>
          <Chip label="Moment" selected={kind === 'moment'} onPress={() => setKind('moment')} />
          <Chip
            label="Keepsake (ticket, note, postcard)"
            selected={kind === 'keepsake'}
            onPress={() => setKind('keepsake')}
          />
        </ChipRow>
      </View>

      {albums.data?.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="small" strong>
            Album
          </Text>
          <ChipRow label="Album" wrap>
            <Chip label="None" selected={!albumId} onPress={() => setAlbumId(null)} />
            {albums.data.map((a) => (
              <Chip
                key={a.id}
                label={a.title}
                selected={albumId === a.id}
                onPress={() => setAlbumId(a.id)}
              />
            ))}
          </ChipRow>
        </View>
      ) : null}

      {isAuthor ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="small" strong>
            Who can see it
          </Text>
          <ChipRow label="Who can see it" wrap>
            <Chip
              icon="people-outline"
              label="Both of us"
              selected={visibility === 'shared'}
              onPress={() => setVisibility('shared')}
            />
            <Chip
              icon="lock-closed-outline"
              label="Just me"
              selected={visibility === 'private'}
              onPress={() => setVisibility('private')}
            />
          </ChipRow>
        </View>
      ) : null}

      {error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label={submitting ? 'Saving…' : submitLabel} loading={submitting} onPress={submit} />
    </View>
  );
}
