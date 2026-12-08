import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { MediaPicker } from '@/components/media/MediaPicker';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  CATEGORIES,
  STATUSES,
  cleanUrl,
  fetchPreview,
  firstUrl,
  useCollections,
  type Idea,
  type IdeaInput,
  type IdeaStatus,
  type Preview,
} from '@/features/inspiration/api';
import type { PickedAsset } from '@/lib/media';
import { useTheme } from '@/theme/ThemeProvider';

import { PreviewCard } from './IdeaCard';

export type IdeaFormResult = {
  input: IdeaInput;
  photo: PickedAsset | null;
  removePhoto: boolean;
};

type Props = {
  initial?: Idea;
  defaultUrl?: string;
  defaultCollection?: string;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (r: IdeaFormResult) => void;
};

export function IdeaForm({
  initial,
  defaultUrl,
  defaultCollection,
  submitLabel,
  submitting,
  onSubmit,
}: Props) {
  const { spacing } = useTheme();
  const collections = useCollections();
  // A link handed over (pasted on the board or shared in) is looked up straight away.
  const handed = !initial && defaultUrl ? cleanUrl(defaultUrl) : null;
  const [url, setUrl] = useState(initial?.url ?? defaultUrl ?? '');
  const [preview, setPreview] = useState<Preview | null>(initial?.preview ?? null);
  const [loading, setLoading] = useState(!!handed);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [titleTouched, setTitleTouched] = useState(!!initial);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [note, setNote] = useState(initial?.personal_note ?? '');
  const [category, setCategory] = useState<string | null>(initial?.category ?? null);
  const [tags, setTags] = useState((initial?.tags ?? []).join(', '));
  const [status, setStatus] = useState<IdeaStatus>(initial?.status ?? 'saved');
  const [collection, setCollection] = useState<string | null>(
    initial?.collection_id ?? defaultCollection ?? null,
  );
  const [photo, setPhoto] = useState<PickedAsset[]>([]);
  const [removePhoto, setRemovePhoto] = useState(false);
  // `looked` drives what's shown; the ref lets a slow response tell it's been superseded.
  const [looked, setLooked] = useState<string | null>(initial?.url ?? handed);
  const lastLooked = useRef<string | null>(initial?.url ?? handed);

  const cleaned = url.trim() ? cleanUrl(url) : null;
  const urlProblem = url.trim() && !cleaned ? 'That doesn’t look like a web link.' : null;

  const lookUp = async (target: string | null) => {
    if (!target || target === lastLooked.current) return;
    lastLooked.current = target;
    setLooked(target);
    setLoading(true);
    applyPreview(target, await fetchPreview(target));
  };

  function applyPreview(target: string, p: Preview | null) {
    if (lastLooked.current !== target) return;
    setLoading(false);
    setPreview(p);
    if (p?.title && !titleTouched) setTitle(p.title.slice(0, 200));
    if (p?.description) setDescription((d) => d || p.description!.slice(0, 2000));
  }

  useEffect(() => {
    if (!handed) return;
    fetchPreview(handed).then((p) => applyPreview(handed, p));
    // Only for the link the screen opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const paste = async () => {
    const text = await Clipboard.getStringAsync();
    const found = firstUrl(text) ?? cleanUrl(text);
    if (found) {
      setUrl(found);
      lookUp(found);
    }
  };

  const tagList = [
    ...new Set(
      tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 20);
  const problem = urlProblem ?? (!title.trim() ? 'Give it a title.' : null);

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.sm }}>
        <TextField
          label="Link (optional)"
          value={url}
          onChangeText={(t) => {
            setUrl(t);
            if (!t.trim()) {
              setPreview(null);
              lastLooked.current = null;
              setLooked(null);
            }
          }}
          onBlur={() => lookUp(cleaned)}
          onSubmitEditing={() => lookUp(cleaned)}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://"
          error={urlProblem ?? undefined}
          hint="Instagram, Pinterest, YouTube, Spotify or any website."
        />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Chip role="button" icon="clipboard-outline" label="Paste link" onPress={paste} />
          {cleaned && cleaned !== looked ? (
            <Chip
              role="button"
              icon="eye-outline"
              label="Get preview"
              onPress={() => lookUp(cleaned)}
            />
          ) : null}
        </View>
        {cleaned && (loading || preview || looked === cleaned) ? (
          <PreviewCard url={cleaned} preview={preview} loading={loading} />
        ) : null}
      </View>

      <TextField
        label="Title"
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setTitleTouched(true);
        }}
        maxLength={200}
      />
      <TextField
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={2000}
      />
      <TextField
        label="Your note (optional)"
        hint="Why you saved it, or what you'd change."
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={2000}
      />

      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Category
        </Text>
        <ChipRow label="Category" wrap>
          {CATEGORIES.map((c) => (
            <Chip
              key={c}
              label={c}
              selected={category === c}
              onPress={() => setCategory(category === c ? null : c)}
            />
          ))}
        </ChipRow>
      </View>

      <TextField
        label="Tags (optional)"
        hint="Separate with commas, like: cosy, rainy day"
        value={tags}
        onChangeText={setTags}
        autoCapitalize="none"
      />

      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Status
        </Text>
        <ChipRow label="Status" wrap>
          {STATUSES.map((s) => (
            <Chip
              key={s.id}
              label={s.label}
              selected={status === s.id}
              onPress={() => setStatus(s.id)}
            />
          ))}
        </ChipRow>
      </View>

      {collections.data?.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="small" strong>
            Collection
          </Text>
          <ChipRow label="Collection" wrap>
            <Chip label="None" selected={!collection} onPress={() => setCollection(null)} />
            {collections.data.map((c) => (
              <Chip
                key={c.id}
                label={c.title}
                selected={collection === c.id}
                onPress={() => setCollection(c.id)}
              />
            ))}
          </ChipRow>
        </View>
      ) : null}

      <MediaPicker
        label="Reference photo (optional)"
        allowVideo={false}
        max={1}
        existing={
          initial?.photo_path && !removePhoto
            ? [{ id: 'photo', thumbUrl: null, path: initial.photo_path, kind: 'image' as const }]
            : []
        }
        onRemoveExisting={() => setRemovePhoto(true)}
        picked={photo}
        onChange={setPhoto}
      />

      <Button
        label={submitLabel}
        disabled={!!problem || loading}
        loading={submitting}
        onPress={() =>
          onSubmit({
            input: {
              url: cleaned,
              provider: cleaned ? (preview?.provider ?? 'web') : 'web',
              title: title.trim(),
              description: description.trim(),
              personal_note: note.trim(),
              category,
              tags: tagList.map((t) => t.slice(0, 30)),
              status,
              collection_id: collection,
              preview_id: cleaned && preview && looked === cleaned ? preview.id : null,
            },
            photo: photo[0] ?? null,
            removePhoto,
          })
        }
      />
    </View>
  );
}
