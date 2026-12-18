import { createFileRoute } from "@tanstack/react-router";
import type { Database } from "@/integrations/supabase/types";
import {
  DOT_MOBILE_API_VERSION,
  mobileProfileUpdateSchema,
  type MobileAppRole,
  type MobileProfileResponse,
} from "@/lib/mobile/contracts";

/**
 * GET /api/v1/mobile/profile — Unified builder identity, ventures, entitlements & stats.
 * PATCH /api/v1/mobile/profile — Update profile fields safely under RLS + SEC-01 role check.
 */
export const Route = createFileRoute("/api/v1/mobile/profile")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const { ctx } = auth;

        const [
          identity,
          ventures,
          dotBuild,
          pingLinked,
          communitiesRes,
          certificatesRes,
          founderRes,
        ] = await Promise.all([
          api.loadMobileIdentity(ctx),
          api.loadUserVenturesForMobile(ctx),
          api.loadDotBuildSummaryForUser(ctx),
          api.checkPingLinked(ctx),
          ctx.supabase
            .from("community_members")
            .select("id", { count: "exact", head: true })
            .eq("founder_id", ctx.userId),
          ctx.supabase
            .from("academy_certificates")
            .select("id", { count: "exact", head: true })
            .eq("user_id", ctx.userId),
          ctx.supabase
            .from("founder_profiles")
            .select("vantage_point")
            .eq("user_id", ctx.userId)
            .maybeSingle(),
        ]);

        const payload: MobileProfileResponse = {
          apiVersion: DOT_MOBILE_API_VERSION,
          profile: identity.profile,
          roles: identity.roles,
          ventures,
          communitiesCount: communitiesRes.count ?? 0,
          certificatesCount: certificatesRes.count ?? 0,
          readinessScore:
            typeof founderRes.data?.vantage_point === "number"
              ? founderRes.data.vantage_point
              : null,
          pingLinked,
          dotBuild,
        };

        return api.mobileJson(payload);
      },

      PATCH: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const { ctx } = auth;

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return api.mobileError("invalid_json", "Request body must be valid JSON.", 400);
        }

        const parsed = mobileProfileUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
          return api.mobileError(
            "validation_error",
            parsed.error.issues[0]?.message || "Invalid profile update.",
            400,
          );
        }

        const data = parsed.data;
        const patch: Database["public"]["Tables"]["profiles"]["Update"] = {};

        if (data.name !== undefined) patch.name = data.name;
        if (data.bio !== undefined) patch.bio = data.bio || null;
        if (data.location !== undefined) patch.location = data.location || null;
        if (data.industry !== undefined) patch.industry = data.industry || null;
        if (data.skills !== undefined) patch.skills = data.skills;
        if (data.website !== undefined) patch.website = data.website || null;
        if (data.linkedin !== undefined) patch.linkedin = data.linkedin || null;

        if (data.username !== undefined) {
          const normalized = data.username?.trim() ? data.username.trim().toLowerCase() : null;
          if (normalized) {
            const { data: conflict } = await supabaseAdmin
              .from("profiles")
              .select("id")
              .eq("username", normalized)
              .neq("id", ctx.userId)
              .maybeSingle();
            if (conflict) {
              return api.mobileError("username_taken", "That username is already in use.", 409);
            }
          }
          patch.username = normalized;
        }

        if (data.activeRole !== undefined) {
          // SEC-01: caller may only switch active_role to a role already granted in `user_roles`
          const identity = await api.loadMobileIdentity(ctx);
          if (!identity.roles.includes(data.activeRole as MobileAppRole)) {
            return api.mobileError(
              "forbidden_role",
              "You can only switch to a workspace role already granted to your account.",
              403,
            );
          }
          patch.active_role = data.activeRole;
        }

        if (Object.keys(patch).length > 0) {
          const { error } = await ctx.supabase.from("profiles").update(patch).eq("id", ctx.userId);
          if (error) {
            return api.mobileError("profile_update_failed", error.message, 400);
          }
        }

        const updated = await api.loadMobileIdentity(ctx);
        return api.mobileJson({
          apiVersion: DOT_MOBILE_API_VERSION,
          profile: updated.profile,
          roles: updated.roles,
          activeRole: updated.activeRole,
        });
      },
    },
  },
});
