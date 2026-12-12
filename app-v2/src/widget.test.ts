import { it, expect, vi } from 'vitest';
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
vi.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => null }));
import { widgetPayload } from './widget';
import { SEED_PLAN } from './plan';

const rec = (kind: string, date: string, data: any): any => ({ id: kind + date, kind, date, data: { ts: 1, ...data }, deleted: false, client_updated_at: 1, dirty: false });

it('payload matches what the v1 widget decodes', () => {
  const recs = [
    rec('session', '2026-12-10', { dayName: 'Chest & Shoulders', ex: [{ name: 'Pec deck', sets: [{ w: '90', r: '14' }, { w: '90', r: '14' }] }] }),
    rec('cardio', '2026-12-09', { min: '25' }), rec('cardio', '2026-12-03', { min: '40' }),
  ];
  const p = widgetPayload(recs, SEED_PLAN, '2026-12-10'); // Thursday; week starts Mon Dec 7
  expect(p.last).toEqual({ name: 'Chest & Shoulders', date: '2026-12-10', volume: 2520, exercises: 1 });
  expect(p.cardioWeekMin).toBe(25);
  expect(p.schedule['2']).toBe('Chest & Shoulders');
  expect(p.weekTarget).toBe(5);
  expect(p.sessions).toEqual([{ date: '2026-12-10', name: 'Chest & Shoulders' }]);
  expect(p.streak).toBeGreaterThanOrEqual(1);
});
