import type { SupabaseClient } from '@supabase/supabase-js';

import { daysUntil } from '@/features/distance/time';
import { snapshot as checkInSnapshot } from '@/features/world/check-in';
import { MOOD_EMOJI, moodLabel, type Mood } from '@/features/world/mood';
import { questionStreak } from '@/features/grow/progress';
import { addDays, daysBetween } from '@/lib/dates';
import { zonedParts } from '@/lib/zoned';
import type { Database } from '@/types/database';

/** Everything the home-screen widget shows. Plain data, so it can be cached. */
export type WidgetSnapshot = {
  signedIn: boolean;
  partnerName: string | null;
  mood: { emoji: string; label: string } | null;
  activity: { emoji: string; label: string } | null;
  line: string | null;
  /** Their latest note to you from the last two days. */
  note: { text: string; unread: boolean } | null;
  /** answer: nobody yet · unlock: they answered, you haven't · waiting: you have · done: both. */
  question: 'answer' | 'unlock' | 'waiting' | 'done' | null;
  streak: number;
  /** "12 days until you meet" in long-distance mode, otherwise days together. */
  counter: { kind: 'meet' | 'together'; days: number } | null;
  updatedAt: string;
};

export const SIGNED_OUT: WidgetSnapshot = {
  signedIn: false,
  partnerName: null,
  mood: null,
  activity: null,
  line: null,
  note: null,
  question: null,
  streak: 0,
  counter: null,
  updatedAt: new Date(0).toISOString(),
};

type Profile = {
  display_name: string | null;
  mood: Mood | null;
  mood_set_at: string | null;
  energy: number | null;
  energy_set_at: string | null;
  activity: string | null;
  status_text: string | null;
  status_set_at: string | null;
};

export type SnapshotInput = {
  me: string;
  partner: Profile | null;
  couple: {
    home_timezone: string;
    anniversary_date: string | null;
    distance_mode: boolean;
    next_meet_on: string | null;
  };
  latestNote: { body: string; deliver_at: string; read_at: string | null } | null;
  answers: { day: string; user_id: string }[];
  partnerAnsweredToday: boolean;
  now: Date;
};

/** Turns raw rows into what the widget shows. Pure, so it's easy to test. */
export function buildSnapshot(i: SnapshotInput): WidgetSnapshot {
  const today = zonedParts(i.now, i.couple.home_timezone).date;
  const p = i.partner;
  const fresh = p
    ? checkInSnapshot(
        {
          mood: p.mood,
          moodSetAt: p.mood_set_at,
          energy: p.energy,
          energySetAt: p.energy_set_at,
          activity: p.activity,
          statusText: p.status_text,
          statusSetAt: p.status_set_at,
        },
        i.now,
      )
    : null;

  const byDay = new Map<string, Set<string>>();
  for (const a of i.answers) {
    const s = byDay.get(a.day) ?? new Set<string>();
    s.add(a.user_id === i.me ? 'me' : 'them');
    byDay.set(a.day, s);
  }
  const both = new Set([...byDay].filter(([, s]) => s.size === 2).map(([d]) => d));
  const mineToday = byDay.get(today)?.has('me') ?? false;
  const theirsToday = i.partnerAnsweredToday || (byDay.get(today)?.has('them') ?? false);

  const noteAge = i.latestNote ? i.now.getTime() - Date.parse(i.latestNote.deliver_at) : Infinity;
  const note =
    i.latestNote && noteAge <= 48 * 3_600_000
      ? { text: i.latestNote.body, unread: !i.latestNote.read_at }
      : null;

  let counter: WidgetSnapshot['counter'] = null;
  if (i.couple.distance_mode && i.couple.next_meet_on) {
    const days = daysUntil(i.couple.next_meet_on, i.couple.home_timezone, i.now);
    if (days >= 0) counter = { kind: 'meet', days };
  }
  if (!counter && i.couple.anniversary_date && i.couple.anniversary_date <= today) {
    counter = { kind: 'together', days: daysBetween(i.couple.anniversary_date, today) };
  }

  return {
    signedIn: true,
    partnerName: p?.display_name?.trim() || (p ? 'Your partner' : null),
    mood: fresh?.mood ? { emoji: MOOD_EMOJI[fresh.mood], label: moodLabel(fresh.mood) } : null,
    activity: fresh?.status?.activity
      ? { emoji: fresh.status.activity.emoji, label: fresh.status.activity.label }
      : null,
    line: fresh?.status?.text ?? null,
    note,
    question: !p
      ? null
      : mineToday
        ? theirsToday
          ? 'done'
          : 'waiting'
        : theirsToday
          ? 'unlock'
          : 'answer',
    streak: questionStreak(both, today),
    counter,
    updatedAt: i.now.toISOString(),
  };
}

/** Loads a fresh snapshot with whatever session the client has. */
export async function fetchSnapshot(
  client: SupabaseClient<Database>,
  now: Date = new Date(),
): Promise<WidgetSnapshot> {
  const { data: auth } = await client.auth.getSession();
  const me = auth.session?.user.id;
  if (!me) return SIGNED_OUT;

  const { data: membership, error } = await client
    .from('couple_members')
    .select('couple_id')
    .eq('user_id', me)
    .is('left_at', null)
    .maybeSingle();
  if (error) throw error;
  if (!membership) return { ...SIGNED_OUT, signedIn: true, updatedAt: now.toISOString() };
  const coupleId = membership.couple_id;

  const [couple, members] = await Promise.all([
    client
      .from('couples')
      .select('home_timezone, anniversary_date, distance_mode, next_meet_on')
      .eq('id', coupleId)
      .single(),
    client.from('couple_members').select('user_id').eq('couple_id', coupleId).is('left_at', null),
  ]);
  if (couple.error) throw couple.error;
  if (members.error) throw members.error;
  const partnerId = members.data.find((m) => m.user_id !== me)?.user_id ?? null;
  const today = zonedParts(now, couple.data.home_timezone).date;

  const [partner, note, answers, partnerAnswered] = await Promise.all([
    partnerId
      ? client
          .from('profiles')
          .select(
            'display_name, mood, mood_set_at, energy, energy_set_at, activity, status_text, status_set_at',
          )
          .eq('id', partnerId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    client
      .from('little_notes')
      .select('body, deliver_at, read_at')
      .eq('recipient_id', me)
      .lte('deliver_at', now.toISOString())
      .order('deliver_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from('daily_answers')
      .select('day, user_id')
      .eq('couple_id', coupleId)
      .gte('day', addDays(today, -120)),
    client.rpc('partner_answered', { p_day: today }),
  ]);
  for (const r of [partner, note, answers, partnerAnswered]) if (r.error) throw r.error;

  return buildSnapshot({
    me,
    partner: partner.data,
    couple: couple.data,
    latestNote: note.data,
    answers: answers.data ?? [],
    partnerAnsweredToday: !!partnerAnswered.data,
    now,
  });
}

export const WIDGET_LINKS = {
  checkIn: 'ourlittleworld://check-in',
  notes: 'ourlittleworld://notes',
  grow: 'ourlittleworld://grow',
} as const;

/** The words on the widget, worked out from a snapshot. */
export function widgetLines(s: WidgetSnapshot) {
  if (!s.signedIn) {
    return {
      emoji: '🏡',
      title: 'Our Little World',
      subtitle: 'Open the app to sign in',
      middle: null,
      counter: null,
      streak: null,
    };
  }
  if (!s.partnerName) {
    return {
      emoji: '💌',
      title: 'Our Little World',
      subtitle: 'Invite your partner to fill this in',
      middle: null,
      counter: null,
      streak: null,
    };
  }
  const name = s.partnerName;
  const subtitle = s.line
    ? `“${s.line}”`
    : s.activity
      ? `${s.activity.emoji} ${s.activity.label}`
      : s.mood
        ? 'Tap to check in too'
        : `Ask how ${name}’s doing`;

  const middle = s.note
    ? { text: `💌 ${s.note.unread ? 'New: ' : ''}${s.note.text}`, uri: WIDGET_LINKS.notes }
    : s.question === 'unlock'
      ? { text: `💬 ${name} answered today’s question. Answer to see it`, uri: WIDGET_LINKS.grow }
      : s.question === 'answer'
        ? { text: '💬 Today’s question is waiting for you both', uri: WIDGET_LINKS.grow }
        : s.question === 'done'
          ? { text: `💬 You’ve both answered today. See what ${name} said`, uri: WIDGET_LINKS.grow }
          : s.question === 'waiting'
            ? { text: `💬 Waiting for ${name} to answer`, uri: WIDGET_LINKS.grow }
            : null;

  const counter = !s.counter
    ? null
    : s.counter.kind === 'meet'
      ? s.counter.days === 0
        ? '✈️ Together today!'
        : `✈️ ${s.counter.days} day${s.counter.days === 1 ? '' : 's'} until you meet`
      : `❤️ ${s.counter.days.toLocaleString('en-GB')} days together`;

  return {
    emoji: s.mood?.emoji ?? '🌫️',
    title: s.mood ? `${name} · ${s.mood.label}` : `${name} hasn’t checked in`,
    subtitle,
    middle,
    counter,
    streak: s.streak > 1 ? `🔥 ${s.streak}` : null,
  };
}
