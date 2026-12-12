// Pure and import-free (runs in Deno and in tests). Turns raw records into the small set of numbers Claude is allowed to see.
export type Row = { kind: string; date: string; deleted?: boolean; data: any };

const num = (v: unknown) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '')); return Number.isFinite(n) ? n : 0; };
const e1rm = (w: number, r: number) => w * (1 + r / 30);
export const addDays = (d: string, n: number) => new Date(new Date(d + 'T12:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);

const topWeight = (sets: any[]) => Math.max(0, ...(sets ?? []).map((s) => (num(s.r) > 0 ? num(s.w) : 0)));
const bestE1 = (sets: any[]) => Math.max(0, ...(sets ?? []).map((s) => (num(s.w) > 0 && num(s.r) > 0 ? e1rm(num(s.w), num(s.r)) : 0)));
const volume = (r: Row) => Math.round((r.data.ex ?? []).reduce((n: number, e: any) => n + (e.sets ?? []).reduce((v: number, s: any) => v + num(s.w) * num(s.r), 0), 0));

export function weeklyAggregate(rows: Row[], today: string) {
  const live = rows.filter((r) => !r.deleted);
  const sessions = live.filter((r) => r.kind === 'session').sort((a, b) => a.date.localeCompare(b.date));
  const inWeek = (r: Row, back: number) => r.date > addDays(today, -7 * (back + 1)) && r.date <= addDays(today, -7 * back);
  const thisWeek = sessions.filter((r) => inWeek(r, 0));
  const lastWeek = sessions.filter((r) => inWeek(r, 1));

  // PRs this week: heaviest set beats every earlier session's heaviest set for that exercise.
  const prs: { name: string; w: number; prev: number }[] = [];
  for (const s of thisWeek) {
    for (const e of s.data.ex ?? []) {
      const w = topWeight(e.sets);
      if (!w) continue;
      let prev = 0;
      for (const o of sessions) if (o.date < s.date) for (const oe of o.data.ex ?? []) if (oe.name === e.name) prev = Math.max(prev, topWeight(oe.sets));
      if (prev > 0 && w > prev && !prs.some((p) => p.name === e.name)) prs.push({ name: e.name, w, prev });
    }
  }

  // Strength movers over 28 days: first vs latest best e1RM, 2+ sessions.
  const series = new Map<string, number[]>();
  for (const s of sessions.filter((r) => r.date > addDays(today, -28))) {
    for (const e of s.data.ex ?? []) { const b = bestE1(e.sets); if (b > 0) series.set(e.name, [...(series.get(e.name) ?? []), b]); }
  }
  const moves = [...series].filter(([, v]) => v.length >= 2).map(([name, v]) => ({ name, pct: Math.round(((v[v.length - 1] - v[0]) / v[0]) * 100), sessions: v.length }));
  moves.sort((a, b) => b.pct - a.pct);

  const cardio = live.filter((r) => r.kind === 'cardio');
  const mins = (back: number) => cardio.filter((r) => inWeek(r, back)).reduce((n, r) => n + num(r.data.min), 0);
  const well = live.filter((r) => r.kind === 'wellness' && inWeek(r, 0));
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

  return {
    sessionsThisWeek: thisWeek.length,
    sessionsLastWeek: lastWeek.length,
    volumeThisWeek: thisWeek.reduce((n, r) => n + volume(r), 0),
    volumeLastWeek: lastWeek.reduce((n, r) => n + volume(r), 0),
    daysTrained: [...new Set(thisWeek.map((r) => r.data.dayName ?? r.data.day))],
    prsThisWeek: prs,
    topGains28d: moves.filter((m) => m.pct > 0).slice(0, 3),
    declines28d: moves.filter((m) => m.pct < -5).slice(-2),
    cardioMinThisWeek: mins(0),
    cardioMinLastWeek: mins(1),
    avgRecoveryPct: avg(well.map((r) => num(r.data.recovery)).filter((x) => x > 0)),
    avgSleepHours: avg(well.map((r) => num(r.data.sleepMin) / 60).filter((x) => x > 0)),
  };
}

/** ISO week key like 2026-W50, from a YYYY-MM-DD date. */
export function isoWeek(date: string): string {
  const d = new Date(date + 'T12:00:00Z');
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - day + 3); // Thursday of this week
  const year = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4, 12));
  const week = 1 + Math.round(((d.getTime() - jan4.getTime()) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
