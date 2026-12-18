import Constants from "expo-constants";

export type DotAppEnv = "development" | "staging" | "production";

interface ExtraConfig {
  appEnv?: string;
  apiBaseUrl?: string;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as ExtraConfig;

function parseEnv(raw: string | undefined): DotAppEnv {
  const normalized = (raw ?? "development").trim().toLowerCase();
  if (normalized === "production") return "production";
  if (normalized === "staging") return "staging";
  return "development";
}

export const MOBILE_ENV = {
  appEnv: parseEnv(process.env.EXPO_PUBLIC_APP_ENV ?? extra.appEnv),
  apiBaseUrl: (
    process.env.EXPO_PUBLIC_DOT_API_URL ??
    extra.apiBaseUrl ??
    "https://www.dotlive.cv"
  )
    .trim()
    .replace(/\/+$/, ""),
  supabaseUrl: (process.env.EXPO_PUBLIC_SUPABASE_URL ?? extra.supabaseUrl ?? "").trim(),
  supabasePublishableKey: (
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    extra.supabasePublishableKey ??
    ""
  ).trim(),
  appVersion: Constants.expoConfig?.version ?? "1.0.0",
} as const;

export const STORAGE_NAMESPACE = `dot_mobile_${MOBILE_ENV.appEnv}`;

export function isSupabaseConfigured(): boolean {
  return Boolean(MOBILE_ENV.supabaseUrl && MOBILE_ENV.supabasePublishableKey);
}
