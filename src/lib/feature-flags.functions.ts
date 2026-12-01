import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  DEFAULT_FEATURE_FLAGS,
  FEATURE_FLAG_KEYS,
  resolveFeatureFlags,
  type FeatureFlags,
} from "./feature-flags";
import { createAurionServerAdapter } from "./aurion/adapter";
import type { AurionConfigStatus } from "./aurion/config";

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

export const getPlatformFeatureFlags = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FeatureFlags> => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("platform_feature_flags")
      .select("key, enabled");

    if (error) {
      // Safe fallback when migration 0009 has not yet been applied to an environment
      return resolveFeatureFlags([], process.env);
    }

    return resolveFeatureFlags(data ?? [], process.env);
  });

export const setPlatformFeatureFlagFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        key: z.enum(FEATURE_FLAG_KEYS),
        enabled: z.boolean(),
      })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.rpc("set_platform_feature_flag", {
      _key: data.key,
      _enabled: data.enabled,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getAurionIntegrationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AurionConfigStatus> => {
    const { supabase } = context;
    const { data } = await supabase
      .from("platform_feature_flags")
      .select("key, enabled");

    const flags = data
      ? resolveFeatureFlags(data, process.env)
      : { ...DEFAULT_FEATURE_FLAGS };

    const adapter = createAurionServerAdapter(process.env, {
      walletEnabled: flags.aurion_wallet_enabled,
      investorEnabled: flags.aurion_investor_enabled,
    });

    return adapter.getConfigStatus();
  });
