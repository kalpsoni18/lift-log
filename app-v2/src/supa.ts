import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

// Tokens in Keychain/Keystore on device; web has no SecureStore, so it falls back to browser storage.
const storage = Platform.OS === 'web' ? AsyncStorage : {
  getItem: (k: string) => SecureStore.getItemAsync(k),
  setItem: (k: string, v: string) => SecureStore.setItemAsync(k, v),
  removeItem: (k: string) => SecureStore.deleteItemAsync(k),
};

// Publishable key is meant to ship in clients; RLS scopes every row. Same project as the v1 app.
export const supa = createClient('https://hustwxqoxtxpourxsyuy.supabase.co', 'sb_publishable_JydoFfqPoCPHZVX1CPGcNg_JxDg0Gw5', {
  auth: { storage, flowType: 'pkce', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
