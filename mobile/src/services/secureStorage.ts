import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'smartlife_access_token';
const REFRESH_TOKEN_KEY = 'smartlife_refresh_token';
const APP_LOCK_KEY = 'smartlife_app_lock_enabled';

export async function saveTokens(accessToken: string, refreshToken: string): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
}

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

export async function setBiometricLockPreference(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(APP_LOCK_KEY, enabled ? '1' : '0');
}

export async function getBiometricLockPreference(): Promise<boolean> {
  const val = await SecureStore.getItemAsync(APP_LOCK_KEY);
  return val === '1';
}
