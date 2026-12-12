import AsyncStorage from '@react-native-async-storage/async-storage';
import { supa } from './supa';
import { Gate, mfaGate } from './rules';

/**
 * Role and factor status are cached per user so a network failure doesn't lock out offline athletes.
 * With no cache and no network the answer is 'error' (closed), never 'ok'.
 */
export async function currentGate(): Promise<Gate> {
  const { data: { session } } = await supa.auth.getSession();
  if (!session) return 'ok';
  const key = 'mfa:' + session.user.id;
  const { data: a } = await supa.auth.mfa.getAuthenticatorAssuranceLevel(); // reads the local JWT
  try {
    const [prof, f] = await Promise.all([
      supa.from('liftlog_profiles').select('role').eq('id', session.user.id).maybeSingle(),
      supa.auth.mfa.listFactors(),
    ]);
    if (prof.error || f.error) throw prof.error ?? f.error;
    const info = { role: prof.data?.role ?? null, hasFactor: f.data.totp.length > 0 };
    await AsyncStorage.setItem(key, JSON.stringify(info));
    return mfaGate(info.role, info.hasFactor, a?.currentLevel);
  } catch {
    const c = await AsyncStorage.getItem(key);
    if (!c) return 'error';
    const info = JSON.parse(c);
    return mfaGate(info.role, info.hasFactor, a?.currentLevel);
  }
}

export async function enroll() {
  const { data, error } = await supa.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Lift Log ' + Date.now() });
  if (error) throw error;
  return { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri };
}

/** Challenge + verify in one step; used both to finish enrolment and to step up to aal2. */
export async function verify(factorId: string, code: string) {
  const { error } = await supa.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
}

export async function verifiedFactorId(): Promise<string | undefined> {
  const { data } = await supa.auth.mfa.listFactors();
  return data?.totp[0]?.id;
}

export async function removeFactor(factorId: string) {
  const { error } = await supa.auth.mfa.unenroll({ factorId });
  if (error) throw error;
}
