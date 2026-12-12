import { it, expect } from 'vitest';
import { planImport, startOfCardio, HKWorkout } from './healthMap';

const w = (start: string, o: Partial<HKWorkout> = {}): HKWorkout => ({ id: start, start, end: start, type: 'Run', minutes: 30, kcal: 250.4, km: 5.126, source: 'Watch', ...o });
const cardio = (id: string): any => ({ id, kind: 'cardio', date: '2026-12-03', data: {}, deleted: false, client_updated_at: 1, dirty: false });

it('id formats give start times', () => {
  expect(startOfCardio('whoop-w-20261203180000')).toBe(Date.UTC(2026, 11, 3, 18, 0, 0));
  expect(startOfCardio('ah-20261203180000')).toBe(Date.UTC(2026, 11, 3, 18, 0, 0));
  expect(startOfCardio('c1796947249400')).toBe(1796947249400);
  expect(startOfCardio('s123')).toBeNull();
});

it('maps a workout to a cardio record with a deterministic id', () => {
  const p = planImport([], [w('2026-12-03T18:00:00Z')]);
  expect(p.add).toHaveLength(1);
  expect(p.add[0].id).toBe('ah-20261203180000');
  expect(p.add[0].data).toMatchObject({ type: 'Run', min: '30', km: '5.13', kcal: '250', source: 'Apple Health' });
});

it('skips strength, short workouts, same id, and anything within 15 min of an existing record', () => {
  const existing = [cardio('whoop-w-20261203180500'), cardio('ah-20261204090000')];
  const p = planImport(existing, [
    w('2026-12-03T18:00:00Z'),                       // 5 min from the WHOOP workout: duplicate
    w('2026-12-04T09:00:00Z'),                       // same id as existing: duplicate
    w('2026-12-05T07:00:00Z', { type: 'Strength' }), // strength
    w('2026-12-05T08:00:00Z', { minutes: 0.4 }),     // too short
    w('2026-12-06T07:00:00Z'),                       // kept
    w('2026-12-06T07:10:00Z'),                       // within 15 min of the one just kept
  ]);
  expect(p.add.map((a) => a.id)).toEqual(['ah-20261206070000']);
  expect([p.skippedStrength, p.skippedDup]).toEqual([1, 3]);
});

it('re-importing the same workouts adds nothing', () => {
  const first = planImport([], [w('2026-12-03T18:00:00Z'), w('2026-12-04T18:00:00Z')]);
  const existing = first.add.map((a) => cardio(a.id));
  expect(planImport(existing, [w('2026-12-03T18:00:00Z'), w('2026-12-04T18:00:00Z')]).add).toHaveLength(0);
});

import { parseShortcutWorkouts } from './healthMap';
it('shortcut JSON: units, aliases, miles, hours, strength flagged', () => {
  const ws = parseShortcutWorkouts(JSON.stringify([
    { start: '2026-12-03T18:00:00Z', minutes: '30 min', kcal: '250 kcal', km: '5.2 km', type: 'Outdoor Run' },
    { start: '2026-12-04T07:00:00Z', duration: '1.5 hr', distance: '3.1 mi', type: 'Walking' },
    { start: '2026-12-05T07:00:00Z', minutes: 45, type: 'Traditional Strength Training' },
    { start: 'garbage', minutes: 10 },
  ]));
  expect(ws).toHaveLength(3);
  expect(ws[0]).toMatchObject({ type: 'Run', minutes: 30, kcal: 250, km: 5.2 });
  expect(ws[1].minutes).toBe(90);
  expect(ws[1].km).toBeCloseTo(4.99, 1);
  expect(ws[2].type).toBe('Strength');
  expect(planImport([], ws).add.map((a) => a.id)).toEqual(['ah-20261203180000', 'ah-20261204070000']);
});
it('shortcut JSON: object form, and clear errors', () => {
  expect(parseShortcutWorkouts('{"workouts":[{"start":"2026-12-03T18:00:00Z","minutes":20,"type":"Cycling"}]}')[0].type).toBe('Bike');
  expect(() => parseShortcutWorkouts('nope')).toThrow(/valid JSON/);
  expect(() => parseShortcutWorkouts('[]')).toThrow(/No workouts/);
  expect(() => parseShortcutWorkouts('[{"start":"x"}]')).toThrow(/valid start/);
});
