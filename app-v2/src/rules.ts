export type Gate = 'ok' | 'challenge' | 'enroll' | 'checking' | 'error';

/** Trainers must have a verified TOTP factor and be at aal2; athletes only when they enrolled one. */
export function mfaGate(role: string | null | undefined, hasFactor: boolean, aal: string | null | undefined): Gate {
  if (hasFactor) return aal === 'aal2' ? 'ok' : 'challenge';
  return role === 'trainer' ? 'enroll' : 'ok';
}

export function assertCanUnlink(identityCount: number) {
  if (identityCount < 2) throw new Error("Can't remove your only sign-in method");
}

export const isEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);

/** Wipe local data when a different account signs in (never when nobody was signed in: first sign-in merges). */
export const shouldWipe = (storedUid: string | null, newUid: string) => !!storedUid && storedUid !== newUid;

export function checkPassword(p: string) {
  if (p.length < 10) throw new Error('Password must be at least 10 characters');
}

/** The morning question: once a day, before noon, only while the day is still undecided. */
export const shouldAskRest = (o: { today: string; lastAsked: string | null; hour: number; hasActivity: boolean; isRest: boolean }) =>
  o.hour < 12 && o.lastAsked !== o.today && !o.hasActivity && !o.isRest;
