import { describe, it, expect } from 'vitest';
import { repRange, restFor, recommend } from './recommend';

describe('recommend', () => {
  it('parses ranges', () => {
    expect(repRange('4 × 10–15')).toEqual({ lo: 10, hi: 15 });
    expect(repRange('2 × 10/arm')).toEqual({ lo: 10, hi: 10 });
  });
  it('rest', () => {
    expect(restFor('3 × 10–12')).toBe(120);
    expect(restFor('4 × 10–15')).toBe(90);
    expect(restFor('3 × 15–20')).toBe(60);
  });
  it('no history', () => expect(recommend('4 × 10–15').w).toBeNull());
  it('acceptance: all sets 15 @100 -> 110 x10', () => {
    const r = recommend('4 × 10–15', Array(4).fill({ w: '100', r: '15' }));
    expect(r).toMatchObject({ w: 110, reps: 10 });
  });
  it('under 100 steps 5', () => expect(recommend('4 × 10–15', [{ w: '50', r: '15' }]).w).toBe(55));
  it('no set hit lo -> drop 10%', () => expect(recommend('4 × 10–15', [{ w: '100', r: '6' }]).w).toBe(90));
  it('otherwise stay, best+1 capped', () => {
    expect(recommend('4 × 10–15', [{ w: '80', r: '12' }, { w: '80', r: '11' }])).toMatchObject({ w: 80, reps: 13 });
    expect(recommend('4 × 10–15', [{ w: '80', r: '15' }, { w: '80', r: '12' }])).toMatchObject({ w: 80, reps: 15 });
  });
});

it('bodyweight sets (weight 0) progress reps instead of asking for a weight', () => {
  expect(recommend('3 × 8–12', [{ w: '0', r: '10' }])).toEqual({ w: 0, reps: 11, text: 'Bodyweight × 11' });
  expect(recommend('3 × 8–12', [{ w: '0', r: '15' }]).reps).toBe(12);
});
