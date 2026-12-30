import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'olimpicos_access_token';
const REFRESH_KEY = 'olimpicos_refresh_token';

async function setValue(key: string, value: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}
async function getValue(key: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') return window.localStorage.getItem(key);
    return null;
  }
  return SecureStore.getItemAsync(key);
}
async function removeValue(key: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const tokenStorage = {
  save: async (accessToken: string, refreshToken: string) => {
    await Promise.all([setValue(ACCESS_KEY, accessToken), setValue(REFRESH_KEY, refreshToken)]);
  },
  getAccess: () => getValue(ACCESS_KEY),
  getRefresh: () => getValue(REFRESH_KEY),
  clear: async () => {
    await Promise.all([removeValue(ACCESS_KEY), removeValue(REFRESH_KEY)]);
  },
};
