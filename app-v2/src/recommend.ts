export type SetRow = { w: string; r: string };

/** "4 × 10–15" -> {lo:10, hi:15}; "2 × 10/arm" -> {10,10}. */
export function repRange(target: string): { lo: number; hi: number } {
  const after = target.split('×')[1] ?? target;
  const n = after.match(/\d+/g)?.map(Number) ?? [10];
  return { lo: n[0], hi: n[1] ?? n[0] };
}

export const restFor = (target: string): number => {
  const { hi } = repRange(target);
  return hi <= 12 ? 120 : hi <= 15 ? 90 : 60;
};

const round25 = (x: number) => Math.round(x / 2.5) * 2.5;

export type Rec = { w: number | null; reps: number; text: string };

/** Double progression. `last` = sets from the previous session of this exercise. */
export function recommend(target: string, last?: SetRow[]): Rec {
  const { lo, hi } = repRange(target);
  const sets = (last ?? []).map((s) => ({ w: parseFloat(s.w), r: parseInt(s.r, 10) })).filter((s) => s.w > 0 && s.r > 0);
  // Bodyweight sets are stored as weight "0": progress the reps.
  const bw = (last ?? []).filter((s) => s.w === '0').map((s) => parseInt(s.r, 10)).filter((r) => r > 0);
  if (!sets.length && bw.length) {
    const reps = Math.min(hi, Math.max(...bw) + 1);
    return { w: 0, reps, text: `Bodyweight × ${reps}` };
  }
  if (!sets.length) return { w: null, reps: hi, text: `Pick a weight you can lift for ${hi} reps with 1–2 in the tank` };
  const W = Math.max(...sets.map((s) => s.w));
  const top = sets.filter((s) => s.w === W);
  if (!sets.some((s) => s.r >= lo)) {
    const w = round25(W * 0.9);
    return { w, reps: lo, text: `${w} lb × ${lo}–${hi} (drop 10%)` };
  }
  if (top.every((s) => s.r >= hi)) {
    const w = W + (W < 100 ? 5 : 10);
    return { w, reps: lo, text: `${w} lb × ${lo}+ (go up)` };
  }
  const reps = Math.min(hi, Math.max(...top.map((s) => s.r)) + 1);
  return { w: W, reps, text: `${W} lb × ${reps}` };
}
