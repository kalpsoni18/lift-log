import type { Rec } from './records';
import { Plan } from './plan';

// Narrow client type so tests can pass a stub.
type Client = { from: (t: string) => any };
export const EPOCH = '1970-01-01T00:00:00Z';

/** Upsert dirty rows in batches of 500. Returns id -> client_updated_at as sent. */
export async function pushDirty(c: Client, uid: string, dirty: Rec[]): Promise<Map<string, number>> {
  const sent = new Map<string, number>();
  for (let i = 0; i < dirty.length; i += 500) {
    const batch = dirty.slice(i, i + 500);
    const rows = batch.map((r) => ({ user_id: uid, id: r.id, kind: r.kind, date: r.date, data: r.data, deleted: r.deleted, client_updated_at: r.client_updated_at }));
    const { error } = await c.from('liftlog_records').upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
    batch.forEach((r) => sent.set(r.id, r.client_updated_at));
  }
  return sent;
}

/** All rows with updated_at > last, 1000 per page. */
export async function pullRecords(c: Client, last: string) {
  const rows: any[] = [];
  let newest = last;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await c.from('liftlog_records').select('id,kind,date,data,deleted,client_updated_at,updated_at')
      .gt('updated_at', last).order('updated_at', { ascending: true }).range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    for (const r of data) if (r.updated_at > newest) newest = r.updated_at;
    if (data.length < 1000) break;
  }
  return { rows, newest };
}

export async function pullPlan(c: Client): Promise<{ plan: Plan; note: string | null } | null> {
  const { data, error } = await c.from('liftlog_plans').select('plan,version,note').maybeSingle();
  if (error) throw error;
  return data ? { plan: { ...(data.plan as Plan), version: data.version }, note: data.note ?? null } : null;
}
