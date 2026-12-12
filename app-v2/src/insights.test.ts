import { it, expect } from 'vitest';
import { e1rm, strengthTrends, sleepRecovery, readiness, sessionsIn } from './insights';

const sess = (date: string, ex: any[]): any => ({ id: 's' + date, kind: 'session', date, data: { ex }, deleted: false, client_updated_at: 1, dirty: false });
const well = (date: string, recovery: any, sleepMin: any): any => ({ id: 'w' + date, kind: 'wellness', date, data: { recovery, sleepMin }, deleted: false, client_updated_at: 1, dirty: false });

it('e1rm and trend from the spec example (lat pulldown 100x8 -> 100x13 is +13%)', () => {
  expect(e1rm(100, 8)).toBeCloseTo(126.67, 1);
  const t = strengthTrends([
    sess('2026-11-27', [{ name: 'Lat pulldown', sets: [{ w: '100', r: '8' }, { w: '90', r: '8' }] }]),
    sess('2026-12-10', [{ name: 'Lat pulldown', sets: [{ w: '100', r: '13' }] }]),
  ]);
  expect(t).toHaveLength(1);
  expect(Math.round(t[0].pct)).toBe(13);
  expect(t[0].stalled).toBe(false);
});

it('ignores empty sets, single sessions and deleted sessions; ranks by change', () => {
  const t = strengthTrends([
    sess('2026-12-01', [{ name: 'A', sets: [{ w: '50', r: '10' }] }, { name: 'B', sets: [{ w: '', r: '' }] }]),
    sess('2026-12-02', [{ name: 'A', sets: [{ w: '60', r: '10' }] }, { name: 'C', sets: [{ w: '10', r: '10' }] }]),
    { ...sess('2026-12-03', [{ name: 'A', sets: [{ w: '999', r: '10' }] }]), deleted: true },
  ]);
  expect(t.map((x) => x.name)).toEqual(['A']);
});

it('stalled needs 4 sessions and no gain in the last 3', () => {
  const mk = (ws: number[]) => ws.map((w, i) => sess('2026-12-0' + (i + 1), [{ name: 'L', sets: [{ w: String(w), r: '10' }] }]));
  expect(strengthTrends(mk([60, 60, 55, 50]))[0].stalled).toBe(true);
  expect(strengthTrends(mk([60, 65, 55, 50]))[0].stalled).toBe(false);
  expect(strengthTrends(mk([60, 55, 50]))[0].stalled).toBe(false); // only 3 sessions
});

it('sleep link: groups, numeric strings and floats, needs 3 nights each', () => {
  const rows = [
    well('2026-11-01', 50, 360), well('2026-11-02', 56.0, '380.0'), well('2026-11-03', 54, 300),
    well('2026-11-04', 70, 460), well('2026-11-05', 72, 480), well('2026-11-06', 68, 450), well('2026-11-07', 99, 420), // 420 is in neither group
  ];
  const s = sleepRecovery(rows)!;
  expect([s.shortN, s.longN]).toEqual([3, 3]);
  expect(Math.round(s.diff)).toBe(17); // (70 - 53.33)
  expect(sleepRecovery(rows.slice(0, 5))).toBeNull();
});

it('readiness thresholds and latest reading', () => {
  const lvl = (r: number) => readiness([well('2026-11-01', r, 400)])!.level;
  expect([lvl(67), lvl(66), lvl(34), lvl(33)]).toEqual(['push', 'normal', 'normal', 'back off']);
  expect(readiness([well('2026-11-01', 20, 1), well('2026-11-05', 80, 1)])!.recovery).toBe(80);
  expect(readiness([])).toBeNull();
});

it('sessionsIn counts a 14 day window including today', () => {
  const rs = ['2026-11-26', '2026-11-27', '2026-12-10', '2026-12-11'].map((d) => sess(d, []));
  expect(sessionsIn(rs, '2026-12-10', 14)).toBe(2); // Nov 27..Dec 10 is 14 days; Nov 26 is out, Dec 11 is the future
});
