import type { SetRow } from './recommend';

export type ExLog = { name: string; sets: SetRow[] };
export type Session = { kind: 'session'; date: string; day: string; dayName: string; ts: number; ex: ExLog[] };
export type Rec = { id: string; kind: string; date: string; data: any; deleted: boolean; client_updated_at: number; dirty: boolean };

const filled = (s: SetRow) => !!s.w && !!s.r;

/** Finishing the same day twice merges into one session (same date + day key). */
export function finishSession(all: Rec[], s: Session, now = Date.now()): Rec[] {
  const clean: Session = { ...s, ex: s.ex.map((x) => ({ ...x, sets: x.sets.filter(filled) })).filter((x) => x.sets.length) };
  const hit = all.find((r) => r.kind === 'session' && !r.deleted && r.data.date === s.date && r.data.day === s.day);
  if (!hit) return [...all, { id: 's' + s.ts, kind: 'session', date: s.date, data: clean, deleted: false, client_updated_at: now, dirty: true }];
  const ex: ExLog[] = (hit.data.ex as ExLog[]).map((x) => ({ ...x, sets: [...x.sets] }));
  for (const n of clean.ex) {
    const m = ex.find((x) => x.name === n.name);
    m ? m.sets.push(...n.sets) : ex.push(n);
  }
  return all.map((r) => (r === hit ? { ...r, data: { ...r.data, ex }, client_updated_at: now, dirty: true } : r));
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
  const body = s.ex.map((x, i) => `*${i + 1}. ${x.name}*\n` + x.sets.map((t, j) => `   • Set ${j + 1}: ${t.w} lb × ${t.r} reps`).join('\n')).join('\n\n');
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
