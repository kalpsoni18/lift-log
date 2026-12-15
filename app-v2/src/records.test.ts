import { addCustom } from './plan';
import { it, expect } from 'vitest';
import { finishSession, shareText, Session, streak } from './records';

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
it('streak: rest days do not break it, unlogged today does not end it', () => {
  // Mon 7, Tue 8, (Wed 9 missed but is a rest day), Thu 10, Fri 11 logged
  const all = ['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11'].map(day);
  expect(streak(all, [3], '2026-12-11')).toEqual({ current: 4, best: 4 });
  expect(streak(all, [3], '2026-12-12')).toEqual({ current: 4, best: 4 }); // today empty, yesterday counts
  expect(streak(all, [], '2026-12-11').current).toBe(2); // Wed not a rest day: breaks it
  expect(streak([], [0], '2026-12-11')).toEqual({ current: 0, best: 0 });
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
