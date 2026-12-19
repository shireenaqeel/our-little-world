import { readFileSync } from 'fs';
import { join } from 'path';

import { goalProgress, growthPoints, plantStage, questionStreak, weekOf } from '../progress';
import { QUESTIONS, questionFor } from '../questions';

const me = 'me';
const them = 'them';
const check = (user: string, day: string, goal = 'g') => ({ goal_id: goal, user_id: user, day });

describe('questions', () => {
  it('has unique ids the database accepts', () => {
    const sql = readFileSync(
      join(__dirname, '../../../../supabase/migrations/20261219000005_grow_together.sql'),
      'utf8',
    );
    const re = new RegExp(/question_id ~ '([^']+)'/.exec(sql)![1]!);
    for (const x of QUESTIONS) expect(x.id).toMatch(re);
    expect(new Set(QUESTIONS.map((x) => x.id)).size).toBe(QUESTIONS.length);
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(90);
  });

  it('gives both of you the same question, and goes through them all before repeating', () => {
    expect(questionFor('2026-12-19', 'couple-1')).toBe(questionFor('2026-12-19', 'couple-1'));
    const seen = new Set<string>();
    for (let i = 0; i < QUESTIONS.length; i++) {
      const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
      seen.add(questionFor(d, 'couple-1').id);
    }
    expect(seen.size).toBe(QUESTIONS.length);
    expect(questionFor('2026-12-19', 'couple-1')).not.toBe(questionFor('2026-12-20', 'couple-1'));
  });
});

describe('goals', () => {
  it('weeks start on Monday', () => {
    expect(weekOf('2026-12-19')).toBe('2026-12-14'); // a Saturday
    expect(weekOf('2026-12-14')).toBe('2026-12-14');
    expect(weekOf('2026-12-20')).toBe('2026-12-14'); // Sunday
  });

  it('counts daily streaks you both kept', () => {
    const checks = [
      check(me, '2026-12-17'),
      check(them, '2026-12-17'),
      check(me, '2026-12-18'),
      check(them, '2026-12-18'),
      check(me, '2026-12-19'),
    ];
    const p = goalProgress('g', 7, checks, me, them, '2026-12-19');
    expect(p).toMatchObject({ meToday: true, partnerToday: false, streak: 2, unit: 'day' });
    checks.push(check(them, '2026-12-19'));
    expect(goalProgress('g', 7, checks, me, them, '2026-12-19').streak).toBe(3);
  });

  it('counts weekly targets you both met', () => {
    const checks = ['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-16'].flatMap((d) => [
      check(me, d),
      check(them, d),
    ]);
    const p = goalProgress('g', 2, checks, me, them, '2026-12-19');
    expect(p).toMatchObject({ myWeek: 2, partnerWeek: 2, streak: 2, unit: 'week' });
  });

  it('grows the plant with things you do together', () => {
    const checks = [check(me, '2026-12-18'), check(them, '2026-12-18'), check(me, '2026-12-19')];
    expect(growthPoints(4, checks, them)).toBe(5);
    expect(plantStage(0)).toMatchObject({ leaves: 3, blooms: 0, next: 3 });
    expect(plantStage(31)).toMatchObject({ leaves: 13, blooms: 1 });
    expect(plantStage(500)).toMatchObject({ blooms: 6, next: null });
  });

  it('counts question streaks', () => {
    const days = new Set(['2026-12-17', '2026-12-18']);
    expect(questionStreak(days, '2026-12-19')).toBe(2);
    expect(questionStreak(new Set(), '2026-12-19')).toBe(0);
  });
});
