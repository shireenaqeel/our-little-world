import { SIGNED_OUT, buildSnapshot, widgetLines, type SnapshotInput } from '../snapshot';

const now = new Date('2026-12-19T15:00:00Z');
const ago = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

const base: SnapshotInput = {
  me: 'me',
  partner: {
    display_name: 'Alex',
    mood: 'rain',
    mood_set_at: ago(2),
    energy: 2,
    energy_set_at: ago(2),
    activity: 'working',
    status_text: 'Deadline at 5',
    status_set_at: ago(2),
  },
  couple: {
    home_timezone: 'UTC',
    anniversary_date: '2025-12-19',
    distance_mode: false,
    next_meet_on: null,
  },
  latestNote: null,
  answers: [
    { day: '2026-12-17', user_id: 'me' },
    { day: '2026-12-17', user_id: 'them' },
    { day: '2026-12-18', user_id: 'me' },
    { day: '2026-12-18', user_id: 'them' },
  ],
  partnerAnsweredToday: true,
  now,
};

describe('widget snapshot', () => {
  it('shows how your partner is doing', () => {
    const s = buildSnapshot(base);
    expect(s).toMatchObject({
      partnerName: 'Alex',
      mood: { emoji: '🌧️', label: 'Low' },
      activity: { emoji: '💻', label: 'Working' },
      line: 'Deadline at 5',
      question: 'unlock',
      streak: 2,
      counter: { kind: 'together', days: 365 },
    });
    const lines = widgetLines(s);
    expect(lines.title).toBe('Alex · Low');
    expect(lines.subtitle).toBe('“Deadline at 5”');
    expect(lines.middle?.uri).toBe('ourlittleworld://grow');
    expect(lines.counter).toBe('❤️ 365 days together');
    expect(lines.streak).toBe('🔥 2');
  });

  it('puts a fresh note first, and drops old ones', () => {
    const fresh = buildSnapshot({
      ...base,
      latestNote: { body: 'Miss you', deliver_at: ago(1), read_at: null },
    });
    expect(widgetLines(fresh).middle).toEqual({
      text: '💌 New: Miss you',
      uri: 'ourlittleworld://notes',
    });
    const old = buildSnapshot({
      ...base,
      latestNote: { body: 'Miss you', deliver_at: ago(72), read_at: null },
    });
    expect(old.note).toBeNull();
  });

  it('counts down to your next meet in long-distance mode', () => {
    const s = buildSnapshot({
      ...base,
      couple: { ...base.couple, distance_mode: true, next_meet_on: '2026-12-31' },
    });
    expect(widgetLines(s).counter).toBe('✈️ 12 days until you meet');
  });

  it('forgets stale check-ins', () => {
    const s = buildSnapshot({
      ...base,
      partner: { ...base.partner!, mood_set_at: ago(30), status_set_at: ago(30) },
    });
    expect(s.mood).toBeNull();
    expect(widgetLines(s).title).toBe('Alex hasn’t checked in');
  });

  it('asks you to sign in when there is no session', () => {
    expect(widgetLines(SIGNED_OUT).subtitle).toBe('Open the app to sign in');
  });
});
