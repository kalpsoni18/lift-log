import type { Rec } from './records';

const num = (v: unknown) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '')); return Number.isFinite(n) ? n : NaN; };

/** Epley estimated one-rep max. */
export const e1rm = (w: number, r: number) => w * (1 + r / 30);

export type Trend = { name: string; sessions: number; values: number[]; first: number; latest: number; pct: number; stalled: boolean };

/** Best e1RM per session for each exercise, oldest to newest. Needs 2+ sessions to make a trend. */
export function strengthTrends(recs: Rec[]): Trend[] {
  const byEx = new Map<string, { date: string; v: number }[]>();
  for (const r of recs) {
    if (r.kind !== 'session' || r.deleted) continue;
    for (const ex of r.data.ex ?? []) {
      const best = Math.max(0, ...(ex.sets ?? []).map((s: any) => { const w = num(s.w), n = num(s.r); return w > 0 && n > 0 ? e1rm(w, n) : 0; }));
      if (best > 0) byEx.set(ex.name, [...(byEx.get(ex.name) ?? []), { date: r.date, v: best }]);
    }
  }
  const out: Trend[] = [];
  for (const [name, pts] of byEx) {
    if (pts.length < 2) continue;
    pts.sort((a, b) => a.date.localeCompare(b.date));
    const values = pts.map((p) => p.v);
    const n = values.length;
    const first = values[0], latest = values[n - 1];
    // Stalled: four or more sessions and none of the last three beat the session before them.
    const stalled = n >= 4 && Math.max(...values.slice(-3)) <= values[n - 4];
    out.push({ name, sessions: n, values, first, latest, pct: ((latest - first) / first) * 100, stalled });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

export type SleepLink = { shortN: number; longN: number; shortAvg: number; longAvg: number; diff: number };

/** Mean recovery after nights under 6.5 h against nights of 7.5 h or more. Null until both groups have 3+ nights. */
export function sleepRecovery(recs: Rec[]): SleepLink | null {
  const short: number[] = [], long: number[] = [];
  for (const r of recs) {
    if (r.kind !== 'wellness' || r.deleted) continue;
    const rec = num(r.data.recovery), min = num(r.data.sleepMin);
    if (!Number.isFinite(rec) || !Number.isFinite(min)) continue;
    if (min < 390) short.push(rec);
    else if (min >= 450) long.push(rec);
  }
  if (short.length < 3 || long.length < 3) return null;
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const shortAvg = avg(short), longAvg = avg(long);
  return { shortN: short.length, longN: long.length, shortAvg, longAvg, diff: longAvg - shortAvg };
}

export type Readiness = { recovery: number; date: string; level: 'push' | 'normal' | 'back off'; advice: string };

/** Latest recovery reading: 67+ push, 34-66 normal, 33 or less back off 10%. */
export function readiness(recs: Rec[]): Readiness | null {
  const w = recs.filter((r) => r.kind === 'wellness' && !r.deleted && Number.isFinite(num(r.data.recovery))).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!w) return null;
  const recovery = num(w.data.recovery);
  if (recovery >= 67) return { recovery, date: w.date, level: 'push', advice: 'Green: push it today.' };
  if (recovery >= 34) return { recovery, date: w.date, level: 'normal', advice: 'Yellow: train as planned.' };
  return { recovery, date: w.date, level: 'back off', advice: 'Red: back off 10% on weights today.' };
}

const addDays = (d: string, n: number) => new Date(new Date(d + 'T12:00:00').getTime() + n * 864e5).toISOString().slice(0, 10);

/** Sessions logged in the last `days` days up to and including today. */
export const sessionsIn = (recs: Rec[], today: string, days: number) =>
  recs.filter((r) => r.kind === 'session' && !r.deleted && r.date > addDays(today, -days) && r.date <= today).length;
