import type { Provider } from './auth';

// Buttons shown only for providers that are switched on in the Supabase dashboard (Auth > Providers).
// Add 'google' | 'apple' | 'azure' here after setting each one up. Company SSO needs a paid plan.
export const OAUTH: Provider[] = [];
export const SSO = false;
