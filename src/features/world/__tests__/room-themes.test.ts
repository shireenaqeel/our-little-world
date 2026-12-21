import { DEFAULT_ROOM_THEME, ROOM_THEMES, roomTheme } from '../room-themes';

describe('room themes', () => {
  it('have unique ids the database accepts', () => {
    const ids = ROOM_THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    // couples.room_theme is checked against this pattern.
    for (const id of ids) expect(id).toMatch(/^[a-z_]{1,30}$/);
  });

  it('use only six-digit hex colours for the room', () => {
    for (const t of ROOM_THEMES) {
      const colours = [
        ...t.stage,
        t.wallLeft,
        t.wallRight,
        t.wallCap,
        t.pattern,
        t.floorA,
        t.floorB,
        t.slabLeft,
        t.slabRight,
        t.rug,
        t.rugTrim,
        t.sofa,
        t.sofaArm,
        ...t.pillows,
        t.curtain,
        t.door,
        t.table,
        t.lampShade,
        t.pot,
      ];
      for (const c of colours) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('falls back to the default theme for an unknown id', () => {
    expect(roomTheme('nope').id).toBe(DEFAULT_ROOM_THEME);
    expect(roomTheme(null).id).toBe(DEFAULT_ROOM_THEME);
  });
});
