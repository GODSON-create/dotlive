/**
 * Platform feature flags — Phase 1 Foundation.
 * Incomplete cross-system integrations default strictly to `false` until verified
 * against their canonical backends (AURION, Ping, GRIOT).
 */

export const FEATURE_FLAG_KEYS = [
  "venture_registry_enabled",
  "findr_enabled",
  "aurion_wallet_enabled",
  "aurion_investor_enabled",
  "capital_partners_enabled",
  "ping_inbox_enabled",
  "ping_live_calls_enabled",
  "griot_enabled",
] as const;

export type FeatureFlagKey = (typeof FEATURE_FLAG_KEYS)[number];
export type FeatureFlags = Record<FeatureFlagKey, boolean>;

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  venture_registry_enabled: true,
  findr_enabled: false,
  aurion_wallet_enabled: false,
  aurion_investor_enabled: false,
  capital_partners_enabled: false,
  ping_inbox_enabled: false,
  ping_live_calls_enabled: false,
  griot_enabled: false,
};

function parseBoolEnv(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return undefined;
}

const ENV_MAP: Record<FeatureFlagKey, string> = {
  venture_registry_enabled: "DOT_FLAG_VENTURE_REGISTRY",
  findr_enabled: "DOT_FLAG_FINDR",
  aurion_wallet_enabled: "DOT_FLAG_AURION_WALLET",
  aurion_investor_enabled: "DOT_FLAG_AURION_INVESTOR",
  capital_partners_enabled: "DOT_FLAG_CAPITAL_PARTNERS",
  ping_inbox_enabled: "DOT_FLAG_PING_INBOX",
  ping_live_calls_enabled: "DOT_FLAG_PING_LIVE_CALLS",
  griot_enabled: "DOT_FLAG_GRIOT",
};

/**
 * Resolves effective feature flags from defaults → database rows → explicit env overrides.
 * Env overrides allow emergency kill-switching without a database write.
 */
export function resolveFeatureFlags(
  dbRows: { key: string; enabled: boolean }[] = [],
  env: Record<string, string | undefined> = {},
): FeatureFlags {
  const result: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS };

  for (const row of dbRows) {
    if (FEATURE_FLAG_KEYS.includes(row.key as FeatureFlagKey)) {
      result[row.key as FeatureFlagKey] = Boolean(row.enabled);
    }
  }

  for (const key of FEATURE_FLAG_KEYS) {
    const envOverride = parseBoolEnv(env[ENV_MAP[key]]);
    if (envOverride !== undefined) {
      result[key] = envOverride;
    }
  }

  return result;
}
