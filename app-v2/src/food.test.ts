import { it, expect } from 'vitest';
import { mealsFor, tiffinDish, totals, toggled, addWater, change } from './food';
import { upsertRecord, removeRecord } from './records';

const n: any = {
  weekday: [{ id: 'b', kcal: 400, protein: 20 }, { id: 'p', trainingOnly: true, kcal: 100, protein: 5 }, { id: 't', tiffin: 'am', kcal: 300, protein: 20 }],
  weekend: [{ id: 'h', kcal: 500, protein: 30 }],
  tiffinMenu: { '2026-12-11': { am: 'Dal' } },
};

it('weekday vs weekend, training-only', () => {
  expect(mealsFor(n, '2026-12-11', false).map((m) => m.id)).toEqual(['b', 't']); // Friday
  expect(mealsFor(n, '2026-12-11', true).map((m) => m.id)).toEqual(['b', 'p', 't']);
  expect(mealsFor(n, '2026-12-12', true).map((m) => m.id)).toEqual(['h']); // Saturday
});
it('tiffin dish + totals', () => {
  expect(tiffinDish(n, '2026-12-11', n.weekday[2])).toBe('Dal');
  expect(tiffinDish(n, '2026-12-10', n.weekday[2])).toBeUndefined();
  expect(totals(n.weekday, ['b', 't'])).toEqual({ planned: { kcal: 800, protein: 45 }, eaten: { kcal: 700, protein: 40 } });
});
it('toggle, water, change', () => {
  expect(toggled(['a'], 'b')).toEqual(['a', 'b']);
  expect(toggled(['a', 'b'], 'a')).toEqual(['b']);
  expect(addWater(0.1, 0.25) + addWater(0, -0.25)).toBe(0.35);
  expect(change('65.5', '66.3')).toBe(0.8);
  expect(change('', '66')).toBeNull();
});
it('upsert replaces by id and marks dirty; remove is soft', () => {
  let all = upsertRecord([], 'f2026-12-11', 'food', '2026-12-11', { meals: ['b'] }, 1);
  all = upsertRecord(all, 'f2026-12-11', 'food', '2026-12-11', { meals: ['b', 't'] }, 2);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ client_updated_at: 2, dirty: true, deleted: false });
  expect(all[0].data.meals).toEqual(['b', 't']);
  expect(removeRecord(all, 'f2026-12-11', 3)[0]).toMatchObject({ deleted: true, client_updated_at: 3, dirty: true });
});
