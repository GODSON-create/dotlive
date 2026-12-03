import { createFileRoute } from "@tanstack/react-router";
import { DOT_MOBILE_API_VERSION, type MobileNetworkResponse } from "@/lib/mobile/contracts";
import { evaluatePingConfig } from "@/lib/ping/config";

/**
 * GET /api/v1/mobile/network
 * Member-scoped discovery feed for DOT Mobile: builders, published ventures,
 * communities, and Ping deep-link connection status (never exposes email/phone).
 */
export const Route = createFileRoute("/api/v1/mobile/network")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const { ctx } = auth;
        const url = new URL(request.url);
        const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
        const industryFilter = (url.searchParams.get("industry") ?? "").trim().toLowerCase();

        const [buildersRes, profilesRes, venturesRes, communitiesRes, pingLinked] =
          await Promise.all([
            ctx.supabase
              .from("builder_profiles")
              .select("id, headline, skills, available")
              .order("updated_at", { ascending: false })
              .limit(40),
            ctx.supabase
              .from("profiles")
              .select("id, dot_id, name, username, industry, location, skills, verified")
              .eq("suspended", false)
              .neq("id", ctx.userId)
              .order("updated_at", { ascending: false })
              .limit(50),
            ctx.supabase
              .from("ventures")
              .select("id, slug, name, tagline, sector, stage, country")
              .eq("lifecycle_status", "published")
              .order("published_at", { ascending: false })
              .limit(30),
            ctx.supabase
              .from("communities")
              .select("id, name, description, category, country, city, referral_code")
              .eq("visibility", "public")
              .order("created_at", { ascending: false })
              .limit(24),
            api.checkPingLinked(ctx),
          ]);

        const builderMetaMap = new Map((buildersRes.data ?? []).map((b) => [b.id, b]));

        let builders = (profilesRes.data ?? [])
          .filter((p) => Boolean(p.name && p.name.trim().length > 0))
          .map((p) => {
            const bMeta = builderMetaMap.get(p.id);
            const skills = Array.from(
              new Set([
                ...(Array.isArray(p.skills) ? p.skills : []),
                ...(Array.isArray(bMeta?.skills) ? bMeta.skills : []),
              ]),
            ).slice(0, 8);
            return {
              id: p.id,
              dotId: p.dot_id,
              name: p.name as string,
              username: p.username,
              headline: bMeta?.headline ?? null,
              industry: p.industry,
              location: p.location,
              skills,
              verified: Boolean(p.verified),
              availableForTeam: Boolean(bMeta?.available),
            };
          });

        let ventures = (venturesRes.data ?? []).map((v) => ({
          id: v.id,
          slug: v.slug,
          name: v.name,
          tagline: v.tagline,
          sector: v.sector,
          stage: v.stage,
          country: v.country,
        }));

        let communities = (communitiesRes.data ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          category: c.category,
          country: c.country,
          city: c.city,
          referralCode: c.referral_code,
        }));

        if (industryFilter) {
          builders = builders.filter((b) => (b.industry ?? "").toLowerCase() === industryFilter);
          ventures = ventures.filter((v) => v.sector.toLowerCase() === industryFilter);
        }

        if (query) {
          builders = builders.filter((b) =>
            [
              b.name,
              b.username ?? "",
              b.headline ?? "",
              b.industry ?? "",
              b.location ?? "",
              ...b.skills,
            ]
              .join(" ")
              .toLowerCase()
              .includes(query),
          );
          ventures = ventures.filter((v) =>
            [v.name, v.tagline ?? "", v.sector, v.stage, v.country ?? ""]
              .join(" ")
              .toLowerCase()
              .includes(query),
          );
          communities = communities.filter((c) =>
            [c.name, c.description ?? "", c.category ?? "", c.country ?? "", c.city ?? ""]
              .join(" ")
              .toLowerCase()
              .includes(query),
          );
        }

        const pingEval = evaluatePingConfig(process.env);
        const pingConfigured = Boolean(pingEval.config);

        const payload: MobileNetworkResponse = {
          apiVersion: DOT_MOBILE_API_VERSION,
          builders: builders.slice(0, 30),
          ventures: ventures.slice(0, 20),
          communities: communities.slice(0, 20),
          ping: {
            linked: pingLinked,
            configured: pingConfigured,
            deepLinkUrl: pingEval.config ? `${pingEval.config.baseUrl}/hub` : null,
          },
        };

        return api.mobileJson(payload);
      },
    },
  },
});
