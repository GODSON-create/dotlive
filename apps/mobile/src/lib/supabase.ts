import { AppState, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, MOBILE_ENV, STORAGE_NAMESPACE } from "./env";

const CHUNK_SIZE = 1800;

/**
 * Chunked Expo SecureStore adapter.
 * Android Keystore / iOS Keychain enforce a ~2048-byte limit per item while
 * Supabase session JSON payloads routinely exceed 2KB. Chunking keeps every
 * sensitive access/refresh token encrypted in hardware-backed secure storage
 * and namespaces keys per environment (`development` / `staging` / `production`).
 */
const secureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    const namespaced = `${STORAGE_NAMESPACE}_${key}`;
    if (Platform.OS === "web") {
      return AsyncStorage.getItem(namespaced);
    }
    try {
      const countRaw = await SecureStore.getItemAsync(`${namespaced}_chunks`);
      if (countRaw) {
        const count = Number(countRaw);
        if (!Number.isFinite(count) || count <= 0) return null;
        const parts: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const part = await SecureStore.getItemAsync(`${namespaced}_c${i}`);
          if (part === null) return null;
          parts.push(part);
        }
        return parts.join("");
      }
      return await SecureStore.getItemAsync(namespaced);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const namespaced = `${STORAGE_NAMESPACE}_${key}`;
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(namespaced, value);
      return;
    }
    const prevCountRaw = await SecureStore.getItemAsync(`${namespaced}_chunks`);
    const prevCount = prevCountRaw ? Number(prevCountRaw) : 0;

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(namespaced, value, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
      if (prevCount > 0) {
        await SecureStore.deleteItemAsync(`${namespaced}_chunks`);
        for (let i = 0; i < prevCount; i += 1) {
          await SecureStore.deleteItemAsync(`${namespaced}_c${i}`);
        }
      }
      return;
    }

    const total = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < total; i += 1) {
      const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${namespaced}_c${i}`, slice, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
    }
    await SecureStore.setItemAsync(`${namespaced}_chunks`, String(total), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    await SecureStore.deleteItemAsync(namespaced).catch(() => undefined);

    if (prevCount > total) {
      for (let i = total; i < prevCount; i += 1) {
        await SecureStore.deleteItemAsync(`${namespaced}_c${i}`).catch(() => undefined);
      }
    }
  },

  async removeItem(key: string): Promise<void> {
    const namespaced = `${STORAGE_NAMESPACE}_${key}`;
    if (Platform.OS === "web") {
      await AsyncStorage.removeItem(namespaced);
      return;
    }
    const countRaw = await SecureStore.getItemAsync(`${namespaced}_chunks`).catch(() => null);
    const count = countRaw ? Number(countRaw) : 0;
    await SecureStore.deleteItemAsync(namespaced).catch(() => undefined);
    if (count > 0) {
      await SecureStore.deleteItemAsync(`${namespaced}_chunks`).catch(() => undefined);
      for (let i = 0; i < count; i += 1) {
        await SecureStore.deleteItemAsync(`${namespaced}_c${i}`).catch(() => undefined);
      }
    }
  },
};

let clientInstance: SupabaseClient | null = null;
let appStateWired = false;

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "BUILD Mobile is missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Configure apps/mobile/.env.local.",
    );
  }
  if (!clientInstance) {
    clientInstance = createClient(MOBILE_ENV.supabaseUrl, MOBILE_ENV.supabasePublishableKey, {
      auth: {
        storage: secureStorageAdapter,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: "pkce",
      },
    });
  }

  if (!appStateWired && Platform.OS !== "web") {
    appStateWired = true;
    AppState.addEventListener("change", (state) => {
      if (state === "active") {
        clientInstance?.auth.startAutoRefresh();
      } else {
        clientInstance?.auth.stopAutoRefresh();
      }
    });
  }

  return clientInstance;
}
