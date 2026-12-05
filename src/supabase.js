import 'react-native-url-polyfill/auto';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

// Split long sessions into small pieces for Android and iOS secure storage.
const storage = {
  async getItem(key) {
    const count = Number(await SecureStore.getItemAsync(key + '.count'));
    if (!count) return null;
    const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(key + '.' + i)));
    return parts.some(part => part === null) ? null : parts.join('');
  },
  async removeItem(key) {
    const count = Number(await SecureStore.getItemAsync(key + '.count'));
    await SecureStore.deleteItemAsync(key + '.count');
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(key + '.' + i);
  },
  async setItem(key, value) {
    await this.removeItem(key);
    const parts = value.match(/[\s\S]{1,500}/g) || [''];
    for (let i = 0; i < parts.length; i++) await SecureStore.setItemAsync(key + '.' + i, parts[i]);
    await SecureStore.setItemAsync(key + '.count', String(parts.length));
  },
};
export const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_KEY, {
  auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
