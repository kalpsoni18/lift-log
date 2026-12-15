import { addCustom } from './plan';
import { it, expect } from 'vitest';
import { finishSession, restDates, shareText, Session, stepDate, streak } from './records';

const s = (sets: any[], ts = 1): Session => ({ kind: 'session', date: '2026-12-10', day: 'CHEST', dayName: 'Chest & Shoulders', ts, ex: [{ name: 'Pec deck', sets }] });

it('two finishes same day -> one session', () => {
  let all = finishSession([], s([{ w: '90', r: '14' }, { w: '', r: '' }]));
  all = finishSession(all, s([{ w: '90', r: '12' }], 2));
  expect(all).toHaveLength(1);
  expect(all[0].data.ex[0].sets).toHaveLength(2);
});
it('share format', () => {
  expect(shareText(s([{ w: '90', r: '14' }]))).toBe(
    "*Today's Logged Workout*\nChest & Shoulders · Thursday, Dec 10, 2026\n\n*1. Pec deck*\n   • Set 1: 90 lb × 14 reps");
});

const day = (date: string): any => ({ id: date, kind: 'session', date, data: {}, deleted: false, client_updated_at: 1, dirty: false });
it('streak: the empty day after a workout is a rest day; two empty days in a row break it', () => {
  const day = (date: string, kind: 'session' | 'cardio' = 'session') => ({ id: kind[0] + date, kind, date, data: {}, deleted: false, client_updated_at: 1, dirty: false }) as any;
  const all = ['2026-12-09', '2026-12-11', '2026-12-13'].map((d) => day(d)); // Wed, Fri, Sun with rest days between
  expect(streak(all, '2026-12-13')).toEqual({ current: 3, best: 3 });
  expect(streak(all, '2026-12-14')).toEqual({ current: 3, best: 3 }); // today is the rest day after Sunday
  expect(streak(all, '2026-12-15').current).toBe(3); // first empty day is still rest, today not over
  expect(streak(all, '2026-12-16').current).toBe(0); // two empty days in a row
  expect(streak([...all, day('2026-12-15', 'cardio')], '2026-12-15').current).toBe(4); // cardio counts
  expect(streak([], '2026-12-11')).toEqual({ current: 0, best: 0 });
});

import { prsFor, prCount } from './records';
const sx = (date: string, ts: number, ex: any[]): any => ({ id: 's' + ts, kind: 'session', date, data: { ts, ex }, deleted: false, client_updated_at: 1, dirty: false });
it('PR: heavier than all earlier sessions, first time is not a PR, empty reps ignored', () => {
  const a = sx('2026-12-01', 1, [{ name: 'Row', sets: [{ w: '100', r: '10' }] }]);
  const b = sx('2026-12-05', 2, [{ name: 'Row', sets: [{ w: '110', r: '8' }, { w: '200', r: '' }] }, { name: 'New', sets: [{ w: '50', r: '10' }] }]);
  const c = sx('2026-12-09', 3, [{ name: 'Row', sets: [{ w: '105', r: '12' }] }]);
  const all = [a, b, c];
  expect(prsFor(all, a)).toEqual([]);
  expect(prsFor(all, b)).toEqual([{ name: 'Row', w: 110, prev: 100 }]);
  expect(prsFor(all, c)).toEqual([]);
  expect(prCount(all, '2026-12-10', 30)).toBe(1);
});


it('addCustom adds once, ignores blanks and case duplicates', () => {
  let l = addCustom([], '  Cable fly ');
  expect(l.map((x) => x.name)).toEqual(['Cable fly']);
  l = addCustom(l, 'cable FLY');
  l = addCustom(l, '   ');
  expect(l).toHaveLength(1);
  expect(l[0].sets).toBe(3);
});

it('stepDate goes back freely, never past today, and crosses month ends', () => {
  expect(stepDate('2026-12-14', -1, '2026-12-14')).toBe('2026-12-13');
  expect(stepDate('2026-12-14', 1, '2026-12-14')).toBe('2026-12-14');
  expect(stepDate('2026-12-01', -1, '2026-12-14')).toBe('2026-11-30');
});

it('streak: days marked as rest never break it; deleted markers do not count', () => {
  const act = (date: string) => ({ id: 's' + date, kind: 'session', date, data: {}, deleted: false, client_updated_at: 1, dirty: false }) as any;
  const rest = (date: string, deleted = false) => ({ id: 'rest-' + date, kind: 'wellness', date, data: { rest: true }, deleted, client_updated_at: 1, dirty: false }) as any;
  const base = [act('2026-12-09'), act('2026-12-13')];
  expect(streak(base, '2026-12-13').current).toBe(1); // 11 and 12 empty in a row
  const marked = [...base, rest('2026-12-11'), rest('2026-12-12')];
  expect(streak(marked, '2026-12-13')).toEqual({ current: 2, best: 2 });
  expect(streak([...base, rest('2026-12-11'), rest('2026-12-12', true)], '2026-12-13').current).toBe(1);
  expect([...restDates(marked)].sort()).toEqual(['2026-12-11', '2026-12-12']);
});

it('share text writes Bodyweight for weight 0', () => {
  expect(shareText(s([{ w: '0', r: '20' }]))).toContain('Set 1: Bodyweight × 20 reps');
});
