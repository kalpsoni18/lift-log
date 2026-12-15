import { it, expect } from 'vitest';
import { mfaGate, assertCanUnlink, isEmail, shouldWipe, checkPassword, shouldAskRest } from './rules';

it('mfa gate', () => {
  expect(mfaGate('athlete', false, 'aal1')).toBe('ok');
  expect(mfaGate('trainer', false, 'aal1')).toBe('enroll');
  expect(mfaGate('trainer', true, 'aal1')).toBe('challenge');
  expect(mfaGate('athlete', true, 'aal1')).toBe('challenge');
  expect(mfaGate('trainer', true, 'aal2')).toBe('ok');
});
it('last identity cannot be unlinked', () => {
  expect(() => assertCanUnlink(1)).toThrow();
  expect(() => assertCanUnlink(2)).not.toThrow();
});
it('email check', () => {
  expect(isEmail('a@b.co')).toBe(true);
  expect(isEmail('')).toBe(false);
  expect(isEmail('a@b')).toBe(false);
});
it('wipe only when another account signs in', () => {
  expect(shouldWipe(null, 'b')).toBe(false);
  expect(shouldWipe('a', 'a')).toBe(false);
  expect(shouldWipe('a', 'b')).toBe(true);
});
it('password min length 10', () => {
  expect(() => checkPassword('123456789')).toThrow();
  expect(() => checkPassword('1234567890')).not.toThrow();
});

it('morning rest question: once a day, mornings only, not when already decided', () => {
  const base = { today: '2026-12-15', lastAsked: '2026-12-14', hour: 8, hasActivity: false, isRest: false };
  expect(shouldAskRest(base)).toBe(true);
  expect(shouldAskRest({ ...base, hour: 12 })).toBe(false);
  expect(shouldAskRest({ ...base, lastAsked: '2026-12-15' })).toBe(false);
  expect(shouldAskRest({ ...base, hasActivity: true })).toBe(false);
  expect(shouldAskRest({ ...base, isRest: true })).toBe(false);
});
