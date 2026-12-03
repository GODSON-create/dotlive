import { createFileRoute } from "@tanstack/react-router";
import { DOT_MOBILE_API_VERSION, type MobileBootstrapResponse } from "@/lib/mobile/contracts";

/**
 * GET /api/v1/mobile/bootstrap
 * Authenticated startup payload for DOT Native Mobile (identity, roles, flags, summary stats).
 */
export const Route = createFileRoute("/api/v1/mobile/bootstrap")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const griot = await import("@/lib/mobile/griot.server");

        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const { ctx } = auth;

        const [identity, flags, ventures, pingLinked, founderRes, assessmentRes, membershipRes] =
          await Promise.all([
            api.loadMobileIdentity(ctx),
            api.loadMobileFeatureFlags(),
            api.loadUserVenturesForMobile(ctx),
            api.checkPingLinked(ctx),
            ctx.supabase
              .from("founder_profiles")
              .select("vantage_point")
              .eq("user_id", ctx.userId)
              .maybeSingle(),
            ctx.supabase
              .from("assessments")
              .select("vantage_point")
              .eq("user_id", ctx.userId)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
            ctx.supabase
              .from("community_members")
              .select("id", { count: "exact", head: true })
              .eq("founder_id", ctx.userId),
          ]);

        const readinessScore =
          founderRes.data?.vantage_point ?? assessmentRes.data?.vantage_point ?? null;
        const griotStatus = griot.evaluateGriotConfig(process.env, flags.griot_enabled);

        const payload: MobileBootstrapResponse = {
          apiVersion: DOT_MOBILE_API_VERSION,
          profile: identity.profile,
          roles: identity.roles,
          activeRole: identity.activeRole,
          onboardingCompleted: identity.onboardingCompleted,
          featureFlags: flags,
          pingLinked,
          griotConfigured: griotStatus.configured,
          stats: {
            venturesCount: ventures.length,
            publishedVenturesCount: ventures.filter((v) => v.lifecycleStatus === "published")
              .length,
            readinessScore: typeof readinessScore === "number" ? readinessScore : null,
            communitiesCount: membershipRes.count ?? 0,
          },
        };

        return api.mobileJson(payload);
      },
    },
  },
});
