import fs from 'node:fs';
import path from 'node:path';

import {
  AVATAR_OPTIONS,
  AVATAR_PARTS,
  avatarLookSchema,
  randomLook,
  resolveLook,
  shade,
} from '../look';

const migration = fs.readFileSync(
  path.join(__dirname, '../../../../supabase/migrations/20261207000001_avatars_and_mood.sql'),
  'utf8',
);

/** Reads the allowed values for one key out of private.is_valid_avatar_look(). */
function sqlOptions(key: string): string[] {
  const match = new RegExp(`look ->> '${key}' = any \\(array\\[([^\\]]+)\\]`).exec(migration);
  if (!match) throw new Error(`no list for ${key} in the migration`);
  return [...match[1]!.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
}

describe('avatar look', () => {
  it.each(AVATAR_PARTS)('allows the same %s options as the database', (part) => {
    expect(sqlOptions(part)).toEqual([...AVATAR_OPTIONS[part]]);
  });

  it('random looks are always valid', () => {
    for (let i = 0; i < 200; i++) {
      expect(avatarLookSchema.safeParse(randomLook()).success).toBe(true);
    }
  });

  it('rejects unknown values and extra keys', () => {
    const look = randomLook();
    expect(avatarLookSchema.safeParse({ ...look, hair: '<b>' }).success).toBe(false);
    expect(avatarLookSchema.safeParse({ ...look, note: 'hi' }).success).toBe(false);
    expect(avatarLookSchema.safeParse(null).success).toBe(false);
  });

  it('uses the stored look when valid and a stable default otherwise', () => {
    const look = randomLook();
    expect(resolveLook(look, 'user-1')).toEqual(look);
    const a = resolveLook(null, 'user-1');
    expect(resolveLook({ broken: true }, 'user-1')).toEqual(a);
    expect(avatarLookSchema.safeParse(a).success).toBe(true);
    expect(resolveLook(null, 'user-2')).not.toEqual(a);
  });

  it('shades colours toward black and white', () => {
    expect(shade('#808080', -1)).toBe('#000000');
    expect(shade('#808080', 1)).toBe('#ffffff');
    expect(shade('#123456', 0)).toBe('#123456');
  });
});
