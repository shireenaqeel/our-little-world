import { MEET, MOMENTS, momentLength, pickMoment, withReach } from '../moments';

const always = (n: number) => () => n;

describe('moments', () => {
  it('picks a sofa moment when you are both sitting', () => {
    const pick = pickMoment(
      [
        { id: 'b', x: 300, seated: true, free: true },
        { id: 'a', x: 200, seated: true, free: true },
      ],
      always(0),
    );
    expect(pick?.moment.where).toBe('sofa');
    // The one on the left leads.
    expect(pick?.a).toBe('a');
    expect(pick?.b).toBe('b');
  });

  it('meets in the middle when standing close, stretching to fit the gap', () => {
    const near = pickMoment(
      [
        { id: 'a', x: 100, seated: false, free: true },
        { id: 'b', x: 100 + MEET.min + 10, seated: false, free: true },
      ],
      always(0),
    );
    const far = pickMoment(
      [
        { id: 'a', x: 100, seated: false, free: true },
        { id: 'b', x: 100 + MEET.max - 5, seated: false, free: true },
      ],
      always(0),
    );
    expect(near?.moment.where).toBe('stand');
    expect(far!.reach).toBeGreaterThan(near!.reach);
  });

  it('does something alone when you are too far apart or one of you is busy', () => {
    const apart = pickMoment(
      [
        { id: 'a', x: 0, seated: false, free: true },
        { id: 'b', x: 400, seated: false, free: true },
      ],
      always(0),
    );
    expect(apart?.moment.where).toBe('solo');
    const busy = pickMoment(
      [
        { id: 'a', x: 100, seated: false, free: true },
        { id: 'b', x: 160, seated: false, free: false },
      ],
      always(0),
    );
    expect(busy?.a).toBe('a');
    expect(busy?.b).toBeUndefined();
    expect(busy?.moment.where).toBe('solo');
  });

  it('does nothing while everyone is sitting alone or busy', () => {
    expect(pickMoment([{ id: 'a', x: 0, seated: true, free: true }], always(0))).toBeNull();
    expect(pickMoment([{ id: 'a', x: 0, seated: false, free: false }], always(0))).toBeNull();
  });

  it('scales only the steps toward each other', () => {
    const keys = withReach(
      [
        [100, { dx: 10, lean: 4 }],
        [200, { lean: 2 }],
      ],
      2,
    );
    expect(keys[0]![1]).toEqual({ dx: 20, lean: 4 });
    expect(keys[1]![1]).toEqual({ lean: 2 });
  });

  it('keeps every moment short and has partner steps for every shared one', () => {
    for (const m of MOMENTS) {
      expect(momentLength(m)).toBeLessThan(5000);
      if (m.where !== 'solo') expect(m.b).toBeDefined();
    }
  });
});
