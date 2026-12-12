import { it, expect } from 'vitest';
import { finishSession, shareText, Session } from './records';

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
