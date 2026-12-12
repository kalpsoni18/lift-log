import { it, expect } from 'vitest';
import { validatePlan } from './validate';
import { SEED_PLAN } from '../../src/plan';

it('accepts the seed plan', () => expect(validatePlan(SEED_PLAN)).toBeNull());
it('rejects bad shapes', () => {
  const day = (o: object = {}) => ({ key: 'A', name: 'A', weekday: 1, exercises: [{ name: 'x', sets: 3, target: '3 × 10' }], ...o });
  expect(validatePlan(null)).toMatch(/object/);
  expect(validatePlan({ days: [] })).toMatch(/1 to 14/);
  expect(validatePlan({ days: [day({ key: 'bad key' })] })).toMatch(/key/);
  expect(validatePlan({ days: [day(), day()] })).toMatch(/Duplicate/);
  expect(validatePlan({ days: [day({ weekday: 7 })] })).toMatch(/weekday/);
  expect(validatePlan({ days: [day({ exercises: [] })] })).toMatch(/exercises/);
  expect(validatePlan({ days: [day({ exercises: [{ name: 'x', sets: 0, target: 't' }] })] })).toMatch(/sets/);
  expect(validatePlan({ days: [day()] })).toBeNull();
});
