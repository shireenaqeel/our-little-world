import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { LittleNote } from '@/features/notes/api';
import { formatDayTime, formatTime } from '@/lib/zoned';

const PAPERS = ['#fff1a8', '#ffd6e5', '#d6f0ff', '#dff7d2', '#eadcff'];
const INK = '#2b2233';

/** A paper colour that stays the same for a note. */
export function paperFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PAPERS[h % PAPERS.length]!;
}

export function noteTime(at: string, now = new Date()) {
  const d = new Date(at);
  return d.toDateString() === now.toDateString() ? formatTime(d) : formatDayTime(d);
}

/** One note on coloured paper, tilted a little. */
export function StickyNote({
  note,
  from,
  tilt = 0,
  time = noteTime(note.deliver_at),
  footer,
}: {
  note: LittleNote;
  from: string;
  tilt?: number;
  /** Defaults to when it arrived. */
  time?: string;
  footer?: React.ReactNode;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${from}: ${note.body}. ${time}`}
      style={{
        backgroundColor: paperFor(note.id),
        padding: 14,
        borderRadius: 6,
        transform: [{ rotate: `${tilt}deg` }],
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
        gap: 6,
      }}
    >
      <Text style={{ color: INK, fontSize: 18, lineHeight: 24 }}>{note.body}</Text>
      <Text variant="small" style={{ color: INK, opacity: 0.7 }}>
        {from} · {time}
      </Text>
      {footer}
    </View>
  );
}
