import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supa } from './supa';
import { assertCanUnlink, checkPassword, isEmail } from './rules';

export type Provider = 'google' | 'apple' | 'azure';
const redirectTo = Linking.createURL('auth/callback');

const used = new Set<string>();

/** Turn an auth callback URL (OAuth, SSO or magic link) into a session. Each code is exchanged once. */
export async function handleAuthUrl(url: string | null) {
  if (!url || !url.includes('auth/callback')) return;
  const code = new URL(url).searchParams.get('code');
  if (!code || used.has(code)) return;
  used.add(code);
  const { error } = await supa.auth.exchangeCodeForSession(code);
  if (error) throw error;
}

async function finish(url: string) {
  const res = await WebBrowser.openAuthSessionAsync(url, redirectTo);
  if (res.type === 'success') await handleAuthUrl(res.url);
}

export async function sendMagicLink(email: string) {
  email = email.trim().toLowerCase();
  if (!isEmail(email)) throw new Error('Enter a valid email');
  const { error } = await supa.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
  if (error) throw error;
}

export async function signInWithProvider(provider: Provider) {
  const { data, error } = await supa.auth.signInWithOAuth({
    provider, options: { redirectTo, skipBrowserRedirect: true, scopes: provider === 'azure' ? 'email' : undefined },
  });
  if (error) throw error;
  await finish(data.url);
}

export async function signInWithCompanySSO(email: string) {
  if (!isEmail(email)) throw new Error('Enter your work email');
  const { data, error } = await supa.auth.signInWithSSO({ domain: email.split('@')[1], options: { redirectTo } });
  if (error) throw error;
  await finish(data.url);
}

export async function linkProvider(provider: Provider) {
  const { data, error } = await supa.auth.linkIdentity({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error) throw error;
  await finish(data.url);
}

/** Last remaining method can't be unlinked (Supabase also enforces >= 2 identities). */
export async function unlinkProvider(provider: string) {
  const { data, error } = await supa.auth.getUserIdentities();
  if (error) throw error;
  assertCanUnlink(data.identities.length);
  const id = data.identities.find((i) => i.provider === provider);
  if (!id) return;
  const { error: e2 } = await supa.auth.unlinkIdentity(id);
  if (e2) throw e2;
}

export const signOutEverywhere = () => supa.auth.signOut({ scope: 'global' });

/** Emails a reset link. The link returns to the app, which fires PASSWORD_RECOVERY and shows the new-password screen. */
export async function sendPasswordReset(email: string) {
  email = email.trim().toLowerCase();
  if (!isEmail(email)) throw new Error('Enter a valid email');
  const { error } = await supa.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

export async function setNewPassword(password: string) {
  checkPassword(password);
  const { error } = await supa.auth.updateUser({ password });
  if (error) throw error;
}
