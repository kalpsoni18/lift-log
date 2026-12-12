import type { Rec } from './records';

export type HKWorkout = { id: string; start: string; end: string; type: string; minutes: number; kcal: number; km: number; source: string };

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WINDOW_MS = 15 * 60 * 1000;

/** Start time of an existing cardio record, from its id (WHOOP "whoop-w-<stamp>", Apple Health "ah-<stamp>", manual "c<ms>"). */
export function startOfCardio(id: string): number | null {
  const m = id.match(/^(?:whoop-w|ah)-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  const c = id.match(/^c(\d{10,})$/);
  return c ? Number(c[1]) : null;
}

/**
 * Turns Apple Health workouts into cardio records. Skips strength workouts, anything already imported (same id),
 * and anything that starts within 15 minutes of an existing cardio record (WHOOP or manual wins).
 */
export function planImport(existing: Rec[], workouts: HKWorkout[]) {
  const cardio = existing.filter((r) => r.kind === 'cardio' && !r.deleted);
  const have = new Set(existing.map((r) => r.id));
  const starts = cardio.map((r) => startOfCardio(r.id)).filter((x): x is number => x !== null);
  const add: { id: string; date: string; data: object }[] = [];
  let skippedStrength = 0, skippedDup = 0;
  for (const w of [...workouts].sort((a, b) => a.start.localeCompare(b.start))) {
    const s = new Date(w.start);
    if (Number.isNaN(s.getTime()) || !(w.minutes >= 1)) continue;
    if (w.type === 'Strength') { skippedStrength++; continue; }
    const id = 'ah-' + stamp(s);
    const t = s.getTime();
    if (have.has(id) || starts.some((x) => Math.abs(x - t) <= WINDOW_MS)) { skippedDup++; continue; }
    starts.push(t); have.add(id);
    add.push({
      id, date: localDate(s),
      data: { type: w.type, min: String(Math.round(w.minutes)), km: w.km > 0 ? (Math.round(w.km * 100) / 100).toString() : '', kcal: w.kcal > 0 ? String(Math.round(w.kcal)) : '', hr: '', steps: '', level: '', notes: '', source: 'Apple Health' },
    });
  }
  return { add, skippedStrength, skippedDup };
}
