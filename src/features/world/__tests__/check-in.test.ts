import { readFileSync } from 'fs';
import { join } from 'path';

import { ACTIVITIES, currentEnergy, currentStatus, energyBar } from '../check-in';

const now = new Date(2026, 11, 19, 15, 0);
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

describe('check-in', () => {
  it('keeps energy for the day it was set', () => {
    expect(currentEnergy(4, hoursAgo(3), now)).toBe(4);
    expect(currentEnergy(4, new Date(2026, 11, 18, 23, 0).toISOString(), now)).toBeNull();
    expect(currentEnergy(null, hoursAgo(1), now)).toBeNull();
  });

  it('keeps what you are up to for six hours', () => {
    expect(currentStatus('gym', 'Leg day', hoursAgo(2), now)).toEqual({
      activity: expect.objectContaining({ id: 'gym', emoji: '🏋️' }),
      text: 'Leg day',
    });
    expect(currentStatus('gym', null, hoursAgo(7), now)).toBeNull();
    expect(currentStatus(null, 'Just a line', hoursAgo(1), now)?.text).toBe('Just a line');
    expect(currentStatus(null, null, hoursAgo(1), now)).toBeNull();
    expect(currentStatus('retired_activity', null, hoursAgo(1), now)?.activity).toBeNull();
  });

  it('draws energy as a battery', () => {
    expect(energyBar(3)).toBe('▰▰▰▱▱');
  });

  it('uses activity ids the database accepts', () => {
    const sql = readFileSync(
      join(__dirname, '../../../../supabase/migrations/20261219000003_check_in.sql'),
      'utf8',
    );
    const re = new RegExp(/activity ~ '([^']+)'/.exec(sql)![1]!);
    for (const a of ACTIVITIES) expect(a.id).toMatch(re);
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length);
  });
});
