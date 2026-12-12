import { it, expect } from 'vitest';
import { mergePulled, markClean, Rec } from './records';
import { pushDirty, pullRecords } from './sync';
import { pickPlan, SEED_PLAN } from './plan';

const r = (id: string, t: number, dirty = false): Rec => ({ id, kind: 'session', date: 'x', data: {}, deleted: false, client_updated_at: t, dirty });

it('merge: newer remote wins even over unsent local, older ignored, new added', () => {
  const out = mergePulled([r('a', 1), r('b', 5), r('c', 1, true)], [r('a', 2), r('b', 3), r('c', 9), r('d', 1)] as any);
  expect(Object.fromEntries(out.map((x) => [x.id, x.client_updated_at]))).toEqual({ a: 2, b: 5, c: 9, d: 1 });
});

it('markClean keeps an edit made while the push was in flight', () => {
  const sent = new Map([['a', 1], ['b', 1]]);
  const cur = [r('a', 1, true), r('b', 2, true)]; // b edited after send
  expect(markClean(cur, sent).map((x) => x.dirty)).toEqual([false, true]);
});

it('pushDirty batches by 500 and reports what it sent', async () => {
  const calls: number[] = [];
  const c = { from: () => ({ upsert: async (rows: any[]) => (calls.push(rows.length), { error: null }) }) };
  const dirty = Array.from({ length: 1001 }, (_, i) => r('i' + i, 7, true));
  const sent = await pushDirty(c, 'u', dirty);
  expect(calls).toEqual([500, 500, 1]);
  expect(sent.size).toBe(1001);
});

it('pullRecords pages and tracks newest updated_at', async () => {
  const page = (n: number, ts: string) => Array.from({ length: n }, (_, i) => ({ id: ts + i, updated_at: ts }));
  const pages = [page(1000, '2026-01-01'), page(2, '2026-02-01')];
  let k = 0;
  const q: any = { select: () => q, gt: () => q, order: () => q, range: async () => ({ data: pages[k++], error: null }) };
  const out = await pullRecords({ from: () => q }, '1970');
  expect(out.rows).toHaveLength(1002);
  expect(out.newest).toBe('2026-02-01');
});

it('cloud plan v1 replaces the seed', () => {
  const cloud = { ...SEED_PLAN, name: 'cloud', version: 1 };
  expect(pickPlan(SEED_PLAN, cloud).name).toBe('cloud');
  expect(pickPlan(cloud, { ...SEED_PLAN, version: 1 }).name).toBe('cloud');
});
