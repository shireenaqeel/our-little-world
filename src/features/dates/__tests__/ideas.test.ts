import { readFileSync } from 'fs';
import { join } from 'path';

import { DATE_IDEAS, VIBES, WHERE, drawIdea, filterIdeas, ideaById } from '../ideas';

describe('date ideas', () => {
  it('has unique ids the database accepts', () => {
    const sql = readFileSync(
      join(__dirname, '../../../../supabase/migrations/20261219000004_date_votes.sql'),
      'utf8',
    );
    const re = new RegExp(/idea_id ~ '([^']+)'/.exec(sql)![1]!);
    for (const i of DATE_IDEAS) expect(i.id).toMatch(re);
    expect(new Set(DATE_IDEAS.map((i) => i.id)).size).toBe(DATE_IDEAS.length);
  });

  it('tags every idea with known places and vibes', () => {
    const where = new Set(WHERE.map((w) => w.id));
    const vibes = new Set(VIBES.map((v) => v.id));
    for (const i of DATE_IDEAS) {
      expect(i.title.length).toBeGreaterThan(0);
      expect(i.detail.length).toBeGreaterThan(10);
      expect(i.where.length).toBeGreaterThan(0);
      i.where.forEach((w) => expect(where).toContain(w));
      i.vibes.forEach((v) => expect(vibes).toContain(v));
    }
  });

  it('has plenty for every filter, including long distance', () => {
    expect(DATE_IDEAS.length).toBeGreaterThanOrEqual(120);
    for (const w of WHERE)
      expect(filterIdeas(DATE_IDEAS, { where: w.id }).length).toBeGreaterThan(25);
    for (const v of VIBES)
      expect(filterIdeas(DATE_IDEAS, { vibe: v.id }).length).toBeGreaterThan(5);
    expect(filterIdeas(DATE_IDEAS, { where: 'apart', free: true }).length).toBeGreaterThan(15);
  });

  it('draws unanswered ideas first and never repeats the current one', () => {
    const pool = ['a', 'b', 'c'].map((id) => ({ ...DATE_IDEAS[0]!, id }));
    expect(drawIdea(pool, new Set(['a', 'b']), null, () => 0)?.id).toBe('c');
    expect(drawIdea(pool, new Set(['a', 'b', 'c']), 'a', () => 0)?.id).toBe('b');
    expect(drawIdea(pool.slice(0, 1), new Set(), 'a', () => 0)?.id).toBe('a');
    expect(drawIdea([], new Set(), null)).toBeNull();
  });

  it('looks ideas up by id', () => {
    expect(ideaById('blanket-fort')?.emoji).toBe('🏰');
    expect(ideaById('retired')).toBeNull();
  });
});
