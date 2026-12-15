import type { SetRow } from './recommend';

export type ExLog = { name: string; sets: SetRow[] };
export type Session = { kind: 'session'; date: string; day: string; dayName: string; ts: number; ex: ExLog[] };
export type Rec = { id: string; kind: string; date: string; data: any; deleted: boolean; client_updated_at: number; dirty: boolean };

const filled = (s: SetRow) => !!s.w && !!s.r;

/** Finishing the same day twice merges into one session (same date + day key). */
export function finishSession(all: Rec[], s: Session, now = Date.now()): Rec[] {
  const clean: Session = { ...s, ex: s.ex.map((x) => ({ ...x, sets: x.sets.filter(filled) })).filter((x) => x.sets.length) };
  const hit = all.find((r) => r.kind === 'session' && !r.deleted && r.data.date === s.date && r.data.day === s.day);
  if (!hit) return [...all, { id: 's' + s.ts, kind: 'session', date: s.date, data: { ...clean, updatedAt: now }, deleted: false, client_updated_at: now, dirty: true }];
  const ex: ExLog[] = (hit.data.ex as ExLog[]).map((x) => ({ ...x, sets: [...x.sets] }));
  for (const n of clean.ex) {
    const m = ex.find((x) => x.name === n.name);
    m ? m.sets.push(...n.sets) : ex.push(n);
  }
  return all.map((r) => (r === hit ? { ...r, data: { ...r.data, ex, updatedAt: now }, client_updated_at: now, dirty: true } : r));
}

/** Most recent previous sets for an exercise, before `date`. */
export function lastSets(all: Rec[], name: string, date: string): { date: string; sets: SetRow[] } | undefined {
  return all
    .filter((r) => r.kind === 'session' && !r.deleted && r.data.date < date)
    .sort((a, b) => b.data.date.localeCompare(a.data.date))
    .flatMap((r) => (r.data.ex as ExLog[]).filter((x) => x.name === name).map((x) => ({ date: r.data.date, sets: x.sets })))[0];
}

/** WhatsApp format: no emojis, no totals. */
export function shareText(s: Session): string {
  const d = new Date(s.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  const body = s.ex.map((x, i) => `*${i + 1}. ${x.name}*\n` + x.sets.map((t, j) => `   • Set ${j + 1}: ${t.w === '0' ? 'Bodyweight' : t.w + ' lb'} × ${t.r} reps`).join('\n')).join('\n\n');
  return `*Today's Logged Workout*\n${s.dayName} · ${d}\n\n${body}`;
}

/** Last write wins: a newer remote row replaces the local one, even if the local one is unsent. Ties keep local. */
export function mergePulled(local: Rec[], remote: Omit<Rec, 'dirty'>[]): Rec[] {
  const m = new Map(local.map((r) => [r.id, r]));
  for (const r of remote) {
    const l = m.get(r.id);
    if (!l || r.client_updated_at > l.client_updated_at) m.set(r.id, { ...r, dirty: false });
  }
  return [...m.values()];
}

/** After a push, clear dirty only for rows unchanged since they were sent, so edits made mid-sync still go out. */
export const markClean = (cur: Rec[], pushed: Map<string, number>): Rec[] =>
  cur.map((r) => (pushed.get(r.id) === r.client_updated_at ? { ...r, dirty: false } : r));

/** Create or replace one record by id. `updatedAt` inside data keeps v1 happy. */
export function upsertRecord(all: Rec[], id: string, kind: string, date: string, data: object, now = Date.now()): Rec[] {
  const rec: Rec = { id, kind, date, data: { ...data, kind, date, updatedAt: now }, deleted: false, client_updated_at: now, dirty: true };
  return all.some((r) => r.id === id) ? all.map((r) => (r.id === id ? rec : r)) : [...all, rec];
}

/** Soft delete so the delete syncs. */
export const removeRecord = (all: Rec[], id: string, now = Date.now()): Rec[] =>
  all.map((r) => (r.id === id ? { ...r, deleted: true, client_updated_at: now, dirty: true } : r));

export const live = (all: Rec[], kind: string) => all.filter((r) => r.kind === kind && !r.deleted);

/** Moves an ISO date by n days, never past `max` (no logging into the future). */
export const stepDate = (d: string, n: number, max: string) => { const r = addDay(d, n); return r > max ? max : r; };
const addDay = (d: string, n: number) => new Date(new Date(d + 'T12:00:00').getTime() + n * 864e5).toISOString().slice(0, 10);

/**
 * Day streak: a day counts if it has a session or cardio. A day with nothing is a rest day, and does not break
 * the streak, when the day before had activity (the trainer's rule: rest the day after a session).
 * A day the user marked as rest also never breaks it. Two empty days in a row break it. Today only counts once logged, but an unlogged today never ends it early.
 */
/** Days the user marked as rest (stored as a wellness row `rest-<date>` with no recovery number, so insights ignore it). */
export const restDates = (all: Rec[]) => new Set(all.filter((r) => r.kind === 'wellness' && !r.deleted && r.data?.rest).map((r) => r.date));

export function streak(all: Rec[], today: string): { current: number; best: number } {
  const days = new Set(all.filter((r) => !r.deleted && (r.kind === 'session' || r.kind === 'cardio')).map((r) => r.date));
  if (!days.size) return { current: 0, best: 0 };
  const marked = restDates(all);
  const rest = (d: string) => marked.has(d) || days.has(addDay(d, -1));
  const first = [...days].sort()[0];
  const run = (from: string) => { // count backwards from `from`
    let n = 0;
    for (let d = from; d >= first; d = addDay(d, -1)) {
      if (days.has(d)) n++;
      else if (!rest(d)) break;
    }
    return n;
  };
  const current = run(days.has(today) || rest(today) ? today : addDay(today, -1));
  let best = 0;
  for (const d of days) best = Math.max(best, run(d));
  return { current, best };
}

const topWeight = (ex: ExLog) => Math.max(0, ...ex.sets.map((s) => (parseInt(s.r, 10) > 0 ? parseFloat(s.w) || 0 : 0)));

export type PR = { name: string; w: number; prev: number };

/** v1 rule: a PR is a heaviest set that beats every earlier session's heaviest set for that exercise. First time doesn't count. */
export function prsFor(all: Rec[], s: Rec): PR[] {
  const key = (r: Rec) => r.date + String(r.data.ts ?? 0);
  const older = all.filter((o) => o.kind === 'session' && !o.deleted && o.id !== s.id && key(o) < key(s));
  const out: PR[] = [];
  for (const e of s.data.ex as ExLog[]) {
    const w = topWeight(e);
    if (!w) continue;
    let prev = 0;
    for (const o of older) for (const oe of o.data.ex as ExLog[]) if (oe.name === e.name) prev = Math.max(prev, topWeight(oe));
    if (prev > 0 && w > prev) out.push({ name: e.name, w, prev });
  }
  return out;
}

/** PR count over sessions dated within the last `days` days. */
export const prCount = (all: Rec[], today: string, days: number) =>
  all.filter((r) => r.kind === 'session' && !r.deleted && r.date > addDay(today, -days) && r.date <= today).reduce((n, r) => n + prsFor(all, r).length, 0);
