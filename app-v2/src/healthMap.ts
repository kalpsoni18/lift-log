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

const typeFor = (t: string) => {
  const s = t.toLowerCase();
  if (/strength|weight|resistance/.test(s)) return 'Strength';
  if (/run/.test(s)) return 'Run';
  if (/walk|hik/.test(s)) return 'Walk';
  if (/cycl|bike|biking/.test(s)) return 'Bike';
  if (/row/.test(s)) return 'Rower';
  if (/stair/.test(s)) return 'StairMaster';
  if (/danc/.test(s)) return 'Dance';
  if (/pickle/.test(s)) return 'Pickleball';
  return 'Other';
};

/** First number in a value like 30, "30", "30 min", "5.2 km". Returns the number and the lowercase text after it. */
const qty = (v: unknown): { n: number; unit: string } => {
  if (typeof v === 'number') return { n: v, unit: '' };
  const m = String(v ?? '').trim().match(/^(-?\d+(?:[.,]\d+)?)\s*([a-zA-Z]*)/);
  return m ? { n: parseFloat(m[1].replace(',', '.')), unit: m[2].toLowerCase() } : { n: NaN, unit: '' };
};

/**
 * Reads the JSON a Shortcut sends: an array (or {workouts: [...]}) of {start, minutes, kcal, km, type}.
 * Tolerates strings with units: "30 min", "1.2 hr", "5.2 km", "3.1 mi", "800 m", "250 kcal".
 * Distances without a unit are taken as km, durations without a unit as minutes.
 */
export function parseShortcutWorkouts(raw: string): HKWorkout[] {
  let j: any;
  try { j = JSON.parse(raw); } catch { throw new Error('That is not valid JSON'); }
  const list: any[] = Array.isArray(j) ? j : Array.isArray(j?.workouts) ? j.workouts : [];
  if (!list.length) throw new Error('No workouts found in that data');
  const out: HKWorkout[] = [];
  for (const w of list) {
    const start = new Date(w?.start ?? w?.startDate ?? '');
    if (Number.isNaN(start.getTime())) continue;
    const d = qty(w.minutes ?? w.duration);
    const minutes = /^h/.test(d.unit) ? d.n * 60 : /^s/.test(d.unit) ? d.n / 60 : d.n;
    const k = qty(w.km ?? w.distance);
    const km = k.unit === 'mi' || k.unit === 'miles' ? k.n * 1.609344 : k.unit === 'm' ? k.n / 1000 : k.n;
    out.push({
      id: start.toISOString(), start: start.toISOString(), end: start.toISOString(),
      type: typeFor(String(w.type ?? w.workoutType ?? '')), minutes: Number.isFinite(minutes) ? minutes : 0,
      kcal: Number.isFinite(qty(w.kcal ?? w.calories).n) ? qty(w.kcal ?? w.calories).n : 0, km: Number.isFinite(km) ? km : 0, source: 'Shortcuts',
    });
  }
  if (!out.length) throw new Error('No workout had a valid start date');
  return out;
}
