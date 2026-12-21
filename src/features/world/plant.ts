/** The plant shows between 2 and 13 leaves. */
export const MIN_LEAVES = 2;
export const MAX_LEAVES = 13;

export const leafCount = (leaves: number) => Math.max(MIN_LEAVES, Math.min(MAX_LEAVES, leaves));

/** Which leaves (0 = the first to grow) carry a flower, spread across the plant. */
export function floweredSlots(leaves: number, blooms: number): Set<number> {
  const n = leafCount(leaves);
  const b = Math.min(Math.max(0, Math.floor(blooms)), n);
  return new Set(Array.from({ length: b }, (_, i) => Math.round(((i + 0.5) * n) / b - 0.5)));
}
