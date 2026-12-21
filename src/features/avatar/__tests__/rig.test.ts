import {
  BASE,
  FEET_Y,
  Motion,
  SEAT_Y,
  anchorY,
  rigFrame,
  sitDown,
  standUp,
  stillPose,
  wave,
} from '../rig';

/** Runs a motion forward in 16 ms frames and returns the last pose. */
function run(m: Motion, from: number, to: number, walking = false) {
  let pose = m.pose;
  for (let t = from; t <= to; t += 16) pose = m.step(t, 0.016, walking, true);
  return pose;
}

describe('rig', () => {
  it('stands on its feet and sits on its seat', () => {
    expect(anchorY(0)).toBe(FEET_Y);
    expect(anchorY(1)).toBe(SEAT_Y);
    const standing = rigFrame(stillPose('stand'));
    const sitting = rigFrame(stillPose('sit'));
    expect(standing.drop).toBe(0);
    expect(sitting.drop).toBe(FEET_Y - SEAT_Y);
    expect(sitting.knees).toBe(true);
    expect(sitting.thighScale).toBeLessThan(0.5);
  });

  it('mirrors when facing left and sends the far arm behind when turned', () => {
    expect(rigFrame({ ...BASE, turn: -0.7 }).mirror).toBe(-1);
    expect(rigFrame({ ...BASE, turn: 0.7 }).mirror).toBe(1);
    expect(rigFrame({ ...BASE, turn: 0.7 }).farArmBehind).toBe(true);
    expect(rigFrame({ ...BASE, turn: 0.1 }).farArmBehind).toBe(false);
  });

  it('plays a move and comes back to rest', async () => {
    const m = new Motion();
    let done = false;
    void m.play(wave(1), 0).then(() => (done = true));
    expect(m.busy).toBe(true);
    const mid = run(m, 0, 700);
    expect(mid.aR).toBeLessThan(-100);
    const end = run(m, 700, 2400);
    await Promise.resolve();
    expect(done).toBe(true);
    expect(m.busy).toBe(false);
    expect(end.aR).toBeCloseTo(BASE.aR);
  });

  it('keeps the end of a kept move, like sitting down', () => {
    const m = new Motion();
    void m.play(sitDown(0.35), 0, { keep: true });
    const p = run(m, 0, 1200);
    expect(p.sit).toBeCloseTo(1);
    expect(p.turn).toBeCloseTo(0.35);
    void m.play(standUp(), 1200, { keep: true });
    expect(run(m, 1200, 2000).sit).toBeCloseTo(0);
  });

  it('fits sitting down to the time it is given', () => {
    const keys = sitDown(0, 350);
    expect(keys[keys.length - 1]![0]).toBe(350);
  });

  it('swings its legs while walking and settles when it stops', () => {
    const m = new Motion();
    let widest = 0;
    for (let t = 0; t < 1500; t += 16) {
      const p = m.step(t, 0.016, true, true);
      widest = Math.max(widest, Math.abs(p.lL));
    }
    expect(widest).toBeGreaterThan(15);
    expect(m.walking).toBe(true);
    const still = run(m, 1500, 3000);
    expect(Math.abs(still.lL)).toBeLessThan(0.5);
    expect(m.walking).toBe(false);
  });

  it('snaps straight to a pose', () => {
    const m = new Motion();
    m.snap(stillPose('sit'));
    expect(m.step(0, 0.016, false, true).sit).toBe(1);
  });

  it('blinks now and then unless asked to keep still', () => {
    const m = new Motion({}, 0, () => 0.5);
    let blinks = 0;
    for (let t = 0; t < 12000; t += 16) {
      m.step(t, 0.016, false);
      if (m.blinking) blinks++;
    }
    expect(blinks).toBeGreaterThan(0);
    const calm = new Motion();
    for (let t = 0; t < 12000; t += 16) calm.step(t, 0.016, false, true);
    expect(calm.blinking).toBe(false);
  });
});
