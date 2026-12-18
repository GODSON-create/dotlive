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
    const { supabase, userId } = context;
    const [{ data }, { data: roleRows }] = await Promise.all([
      supabase.from("platform_feature_flags").select("key, enabled"),
      supabase.from("user_roles").select("role").eq("user_id", userId),
    ]);

    const flags = data
      ? resolveFeatureFlags(data, process.env)
      : { ...DEFAULT_FEATURE_FLAGS };

    const adapter = createAurionServerAdapter(process.env, {
      walletEnabled: flags.aurion_wallet_enabled,
      investorEnabled: flags.aurion_investor_enabled,
    });

    const fullStatus = adapter.getConfigStatus();
    const isAdmin = (roleRows ?? []).some(
      (r) => r.role === "admin" || r.role === "super_admin",
    );

    if (isAdmin) return fullStatus;

    // Redact internal env diagnostics for non-admin members
    return {
      projectRef: fullStatus.projectRef,
      state: fullStatus.state,
      present: {
        AURION_API_BASE_URL: false,
        AURION_SERVICE_TOKEN: false,
        AURION_WEBHOOK_SECRET: false,
      },
      problems: [],
    };
  });
