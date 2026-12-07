import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { MOODS, currentMood, moodLabel } from '../mood';

describe('mood weather', () => {
  const now = new Date(2026, 11, 7, 15, 0);

  it('keeps a mood set today', () => {
    expect(currentMood('rain', new Date(2026, 11, 7, 0, 5).toISOString(), now)).toBe('rain');
  });

  it('drops a mood set on an earlier day', () => {
    expect(currentMood('sun', new Date(2026, 11, 6, 23, 59).toISOString(), now)).toBeNull();
  });

  it('treats a missing mood or time as unset', () => {
    expect(currentMood(null, now.toISOString(), now)).toBeNull();
    expect(currentMood('sun', null, now)).toBeNull();
    expect(currentMood('sun', 'not a date', now)).toBeNull();
  });

  it('offers exactly the moods the database accepts', () => {
    const sql = readFileSync(
      join(__dirname, '../../../../supabase/migrations/20261207000001_avatars_and_mood.sql'),
      'utf8',
    );
    const values = /create type public\.mood_weather_t as enum \(([^)]*)\)/i
      .exec(sql)![1]!
      .match(/'([^']+)'/g)!
      .map((v) => v.slice(1, -1));
    expect(MOODS.map((m) => m.id)).toEqual(values);
    expect(moodLabel('part')).toBe('A bit cloudy');
  });
});
