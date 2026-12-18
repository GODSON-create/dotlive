import { createFileRoute } from "@tanstack/react-router";
import type { Database } from "@/integrations/supabase/types";
import {
  DOT_MOBILE_API_VERSION,
  mobileOnboardingInputSchema,
  type MobileAppRole,
} from "@/lib/mobile/contracts";
import { SELF_ASSIGNABLE_ROLES, type AppRole } from "@/lib/constants";
import { resolveSelfAssignableRoleUpdate } from "@/lib/user.functions";
import { slugifyVentureName } from "@/lib/ventures";

/**
 * POST /api/v1/mobile/onboarding
 * Progressive mobile builder onboarding.
 * Reuses DOT's canonical `profiles`, `user_roles` (with SEC-01 role safety),
 * `builder_profiles`, and optional `founder_profiles` — zero duplicate user tables.
 */
export const Route = createFileRoute("/api/v1/mobile/onboarding")({
  server: {
    handlers: {
      POST: async ({ request }) => {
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

        const parsed = mobileOnboardingInputSchema.safeParse(rawBody);
        if (!parsed.success) {
          return api.mobileError(
            "validation_error",
            parsed.error.issues[0]?.message || "Invalid onboarding fields.",
            400,
          );
        }

        const data = parsed.data;
        const normalizedUsername = data.username?.trim()
          ? data.username.trim().toLowerCase()
          : null;

        if (normalizedUsername) {
          const { data: existingUser } = await supabaseAdmin
            .from("profiles")
            .select("id")
            .eq("username", normalizedUsername)
            .neq("id", ctx.userId)
            .maybeSingle();

          if (existingUser) {
            return api.mobileError(
              "username_taken",
              "That username is already claimed. Pick another handle.",
              409,
            );
          }
        }

        // 1. Enforce SEC-01 self-assignable role resolution (preserves any admin/investor grants)
        const { data: currentRoleRows, error: roleFetchErr } = await supabaseAdmin
          .from("user_roles")
          .select("role")
          .eq("user_id", ctx.userId);

        if (roleFetchErr) {
          return api.mobileError("role_fetch_failed", roleFetchErr.message, 500);
        }

        const currentRoles = (currentRoleRows ?? []).map((r) => r.role as AppRole);
        const resolution = resolveSelfAssignableRoleUpdate(currentRoles, data.roles);
        if (!resolution.ok) {
          return api.mobileError("forbidden_role", resolution.error, 403);
        }

        const { error: deleteRoleErr } = await supabaseAdmin
          .from("user_roles")
          .delete()
          .eq("user_id", ctx.userId)
          .in("role", SELF_ASSIGNABLE_ROLES);

        if (deleteRoleErr) {
          return api.mobileError("role_update_failed", deleteRoleErr.message, 500);
        }

        if (resolution.selfAssignable.length > 0) {
          const { error: insRoleErr } = await supabaseAdmin
            .from("user_roles")
            .insert(resolution.selfAssignable.map((role) => ({ user_id: ctx.userId, role })));
          if (insRoleErr) {
            return api.mobileError("role_insert_failed", insRoleErr.message, 500);
          }
        }

        const preferredActiveRole = resolution.finalRoles.includes(data.roles[0])
          ? data.roles[0]
          : resolution.finalRoles[0];

        // 2. Update canonical `profiles` row via user-scoped RLS client
        const profilePatch: Database["public"]["Tables"]["profiles"]["Update"] = {
          name: data.name,
          active_role: preferredActiveRole,
          industry: data.industry || null,
          location: data.location || null,
          bio: data.bio || null,
          skills: data.skills,
        };
        if (normalizedUsername !== null) {
          profilePatch.username = normalizedUsername;
        }

        const { error: profErr } = await ctx.supabase
          .from("profiles")
          .update(profilePatch)
          .eq("id", ctx.userId);

        if (profErr) {
          return api.mobileError("profile_update_failed", profErr.message, 500);
        }

        // 3. Upsert `builder_profiles` so Network discovery can show builder availability & skills
        const objectiveHeadlineMap: Record<typeof data.objective, string> = {
          create_venture: `Founder · ${data.industry || "Multi-sector"}`,
          join_venture: `Builder seeking venture team · ${data.industry || "Technology"}`,
          develop_skills: `Builder · ${data.experienceLevel.replace("_", " ")}`,
          explore_opportunities: `Ecosystem Builder · ${data.industry || "Innovation"}`,
        };

        await ctx.supabase.from("builder_profiles").upsert(
          {
            id: ctx.userId,
            headline: objectiveHeadlineMap[data.objective],
            bio: data.bio || null,
            skills: data.skills,
            available: data.objective === "join_venture",
          },
          { onConflict: "id" },
        );

        // 4. If user chose to create a venture and supplied a name, store baseline in founder_profiles
        //    and also seed a canonical draft in `public.ventures` so Home & Build reflect it immediately.
        if (data.objective === "create_venture" || data.ventureName) {
          const cleanVentureName = data.ventureName?.trim() || null;
          await ctx.supabase.from("founder_profiles").upsert(
            {
              user_id: ctx.userId,
              venture_name: cleanVentureName,
              industry: data.industry || null,
              stage: data.ventureStage || "Idea",
              country: data.location || null,
              bio: data.bio || null,
              founder_archetype: data.experienceLevel,
            },
            { onConflict: "user_id" },
          );

          if (cleanVentureName && cleanVentureName.length >= 2) {
            const existingVentures = await api.loadUserVenturesForMobile(ctx);
            const alreadyExists = existingVentures.some(
              (v) => v.name.toLowerCase() === cleanVentureName.toLowerCase(),
            );
            if (!alreadyExists) {
              const slug = `${slugifyVentureName(cleanVentureName)}-${Math.random().toString(36).slice(2, 6)}`;
              await ctx.supabase.rpc("create_venture_draft", {
                _name: cleanVentureName,
                _slug: slug,
                _sector: data.industry || "Other",
                _stage: data.ventureStage || "Idea",
                _country: data.location || undefined,
              });
            }
          }
        }

        const identity = await api.loadMobileIdentity(ctx);

        return api.mobileJson({
          apiVersion: DOT_MOBILE_API_VERSION,
          success: true,
          profile: identity.profile,
          roles: identity.roles as MobileAppRole[],
          activeRole: identity.activeRole,
          onboardingCompleted: identity.onboardingCompleted,
        });
      },
    },
  },
});
