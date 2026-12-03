import { createFileRoute } from "@tanstack/react-router";
import {
  DOT_MOBILE_API_VERSION,
  type MobileHomeResponse,
  type MobileOpportunityDto,
} from "@/lib/mobile/contracts";

/**
 * GET /api/v1/mobile/home
 * Role-adaptive Home Command Centre payload for DOT Native Mobile.
 */
export const Route = createFileRoute("/api/v1/mobile/home")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const griot = await import("@/lib/mobile/griot.server");

        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const { ctx } = auth;

        const [
          identity,
          flags,
          ventures,
          dotBuild,
          pingLinked,
          founderRes,
          assessmentsRes,
          membershipsRes,
          eventsRes,
          pitchathonsRes,
        ] = await Promise.all([
          api.loadMobileIdentity(ctx),
          api.loadMobileFeatureFlags(),
          api.loadUserVenturesForMobile(ctx),
          api.loadDotBuildSummaryForUser(ctx),
          api.checkPingLinked(ctx),
          ctx.supabase
            .from("founder_profiles")
            .select("stage, vantage_point")
            .eq("user_id", ctx.userId)
            .maybeSingle(),
          ctx.supabase
            .from("assessments")
            .select("vantage_point, created_at")
            .eq("user_id", ctx.userId)
            .order("created_at", { ascending: true })
            .limit(12),
          ctx.supabase
            .from("community_members")
            .select("communities(id, name, category, city, country)")
            .eq("founder_id", ctx.userId)
            .order("joined_at", { ascending: false })
            .limit(6),
          ctx.supabase
            .from("events")
            .select("id, title, description, event_date, speaker")
            .order("event_date", { ascending: true })
            .limit(4),
          ctx.supabase
            .from("pitchathons")
            .select("id, title, description, prize, start_date, status")
            .in("status", ["open", "active", "upcoming"])
            .order("start_date", { ascending: true })
            .limit(3),
        ]);

        const assessments = assessmentsRes.data ?? [];
        const trend = assessments
          .map((a) => Number(a.vantage_point ?? 0))
          .filter((n) => Number.isFinite(n));
        const latestScore =
          founderRes.data?.vantage_point ??
          (assessments.length > 0 ? assessments[assessments.length - 1].vantage_point : null);

        const primaryVenture = ventures[0] ?? null;
        const stage = primaryVenture?.stage || founderRes.data?.stage || "Idea";

        const communities = (membershipsRes.data ?? [])
          .map((row) => row.communities)
          .filter(
            (
              c,
            ): c is {
              id: string;
              name: string;
              category: string | null;
              city: string | null;
              country: string | null;
            } => Boolean(c && typeof c === "object" && "id" in c && "name" in c),
          );

        const opportunities: MobileOpportunityDto[] = [
          {
            id: "dot-build-2027",
            kind: "programme",
            title: "DOT BUILD 2027",
            subtitle:
              "10,000 builders · 90 days · $100,000 stated builder development package value",
            badge: dotBuild.enrolled ? "Enrolled" : "Cohort 2027",
            dateLabel: "90-Day Cohort",
            targetRoute: "/programme/dot-build-2027",
          },
        ];

        for (const p of pitchathonsRes.data ?? []) {
          opportunities.push({
            id: `pitch-${p.id}`,
            kind: "pitchathon",
            title: p.title,
            subtitle:
              p.description || (p.prize ? `Prize pool: ${p.prize}` : "Live builder pitchathon"),
            badge: p.status === "open" ? "Open" : "Pitchathon",
            dateLabel: p.start_date
              ? new Date(p.start_date).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })
              : null,
            targetRoute: "/(tabs)/network",
          });
        }

        for (const ev of eventsRes.data ?? []) {
          opportunities.push({
            id: `event-${ev.id}`,
            kind: "event",
            title: ev.title,
            subtitle: ev.speaker
              ? `Session with ${ev.speaker}`
              : (ev.description ?? "DOT builder session"),
            badge: "Session",
            dateLabel: ev.event_date
              ? new Date(ev.event_date).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })
              : null,
            targetRoute: "/(tabs)/learn",
          });
        }

        const nextActions = api.buildMobilePriorityActions({
          profile: identity.profile,
          ventures,
          readinessScore: typeof latestScore === "number" ? latestScore : null,
          dotBuild,
          communitiesCount: communities.length,
        });

        const griotStatus = griot.evaluateGriotConfig(process.env, flags.griot_enabled);
        const suggestedPrompts = griot.buildContextualGriotPrompts({
          activeRole: identity.activeRole,
          primaryVentureName: primaryVenture?.name ?? null,
          primaryVentureStage: primaryVenture?.stage ?? null,
          industry: identity.profile.industry ?? primaryVenture?.sector ?? null,
        });

        const payload: MobileHomeResponse = {
          apiVersion: DOT_MOBILE_API_VERSION,
          profile: identity.profile,
          activeRole: identity.activeRole,
          roles: identity.roles,
          readiness: {
            score: typeof latestScore === "number" ? latestScore : null,
            stage,
            assessmentsCount: assessments.length,
            trend,
          },
          ventures,
          nextActions,
          opportunities: opportunities.slice(0, 6),
          communities,
          dotBuild,
          griot: {
            enabled: griotStatus.enabled,
            configured: griotStatus.configured,
            statusLabel:
              griotStatus.state === "ready"
                ? "Connected"
                : griotStatus.state === "not_configured"
                  ? "Awaiting GRIOT key"
                  : "Flagged off",
            suggestedPrompts,
          },
          pingLinked,
        };

        return api.mobileJson(payload);
      },
    },
  },
});
