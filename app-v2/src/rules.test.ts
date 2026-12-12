import { it, expect } from 'vitest';
import { mfaGate, assertCanUnlink, isEmail, shouldWipe, checkPassword } from './rules';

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
