import { createFileRoute } from "@tanstack/react-router";
import { evaluatePingConfig } from "@/lib/ping/config";
import { verifyRequestSignature } from "@/lib/ping/state";
import { PING_API_VERSION } from "@/lib/ping/contracts";
import { buildPingDeepLink } from "@/lib/ping/deep-links";
import { checkPingRateLimit } from "@/lib/ping/service";

/**
 * GET /api/v1/ping/previews/venture?slug=<slug>
 * Signed server-to-server endpoint enabling Ping to render rich, public-safe
 * venture discovery cards linking directly to the exact DOT venture page.
 * Strictly returns published ventures only and NEVER leaks private financials or contacts.
 */
export const Route = createFileRoute("/api/v1/ping/previews/venture")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { config } = evaluatePingConfig(process.env);
        if (!config) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "ping_not_configured" },
            { status: 503 },
          );
        }

        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
        const rate = checkPingRateLimit(`ping:preview:${ip}`, 90, 60_000);
        if (!rate.allowed) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "rate_limited" },
            { status: 429 },
          );
        }

        const url = new URL(request.url);
        const slug = (url.searchParams.get("slug") ?? "").trim().toLowerCase();
        if (!slug || !/^[a-z0-9-]{2,100}$/.test(slug)) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "invalid_slug" },
            { status: 400 },
          );
        }

        const ok = await verifyRequestSignature(
          config.webhookSecret,
          request.headers.get("x-ping-timestamp"),
          request.headers.get("x-ping-signature"),
          `GET:/api/v1/ping/previews/venture?slug=${slug}`,
        );
        if (!ok) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "invalid_signature" },
            { status: 401 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: venture, error } = await supabaseAdmin
          .from("ventures")
          .select("id, slug, name, logo_url, tagline, sector, stage, country, city, published_at")
          .eq("slug", slug)
          .eq("lifecycle_status", "published")
          .maybeSingle();

        if (error || !venture) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "venture_not_found" },
            { status: 404 },
          );
        }

        const origin = process.env.APP_ORIGIN?.trim() || url.origin;
        return Response.json({
          ok: true,
          api_version: PING_API_VERSION,
          preview: {
            id: venture.id,
            slug: venture.slug,
            name: venture.name,
            logo_url: venture.logo_url,
            tagline: venture.tagline,
            sector: venture.sector,
            stage: venture.stage,
            location: [venture.city, venture.country].filter(Boolean).join(", ") || null,
            published_at: venture.published_at,
            deep_link: buildPingDeepLink({
              origin,
              destination: `/venture/${venture.slug}`,
              campaign: "ping_venture_preview",
            }),
          },
        });
      },
    },
  },
});
