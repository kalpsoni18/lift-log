import { it, expect } from 'vitest';
import { weeklyAggregate, isoWeek, Row } from './aggregate';

const s = (date: string, dayName: string, ex: any[]): Row => ({ kind: 'session', date, data: { dayName, ex } });
it('aggregates a week: sessions, volume, PR, gains, cardio, recovery', () => {
  const rows: Row[] = [
    s('2026-12-01', 'Back', [{ name: 'Row', sets: [{ w: '100', r: '10' }] }]),               // last week (Dec 1 is in (Nov 26, Dec 3])
    s('2026-12-08', 'Back', [{ name: 'Row', sets: [{ w: '110', r: '10' }, { w: '110', r: '10' }] }]), // this week (Dec 3, Dec 10]
    { kind: 'cardio', date: '2026-12-09', data: { min: '25' } },
    { kind: 'cardio', date: '2026-12-02', data: { min: '40' } },
    { kind: 'wellness', date: '2026-12-09', data: { recovery: 60, sleepMin: 420 } },
    { kind: 'wellness', date: '2026-12-08', data: { recovery: 70, sleepMin: 480 } },
    { kind: 'session', date: '2026-12-09', deleted: true, data: { dayName: 'X', ex: [{ name: 'Row', sets: [{ w: '999', r: '10' }] }] } },
  ];
  const a = weeklyAggregate(rows, '2026-12-10');
  expect(a.sessionsThisWeek).toBe(1);
  expect(a.sessionsLastWeek).toBe(1);
  expect(a.volumeThisWeek).toBe(2200);
  expect(a.prsThisWeek).toEqual([{ name: 'Row', w: 110, prev: 100 }]);
  expect(a.topGains28d[0].name).toBe('Row');
  expect(a.cardioMinThisWeek).toBe(25);
  expect(a.cardioMinLastWeek).toBe(40);
  expect(a.avgRecoveryPct).toBe(65);
  expect(a.avgSleepHours).toBe(7.5);
});
it('ISO week keys', () => {
  expect(isoWeek('2026-12-10')).toBe('2026-W50');
  expect(isoWeek('2026-01-01')).toBe('2026-W01');
  expect(isoWeek('2027-01-03')).toBe('2026-W53'); // Sunday still belongs to the week of Dec 28
});
