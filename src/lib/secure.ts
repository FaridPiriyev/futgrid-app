import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * The refresh token lives in the phone's keychain (iOS) / keystore (Android).
 * The browser preview has no keychain, so it falls back to localStorage there.
 */
const web = Platform.OS === "web";

export async function readSecret(key: string): Promise<string | null> {
  try {
    if (web) return globalThis.localStorage?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function writeSecret(key: string, value: string): Promise<void> {
  try {
    if (web) globalThis.localStorage?.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // Not saved: the user simply signs in again next time.
  }
}

export async function deleteSecret(key: string): Promise<void> {
  try {
    if (web) globalThis.localStorage?.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  } catch {
    // Nothing to remove.
  }
}
