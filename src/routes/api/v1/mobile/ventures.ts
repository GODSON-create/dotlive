import { createFileRoute } from "@tanstack/react-router";
import { DOT_MOBILE_API_VERSION, mobileCreateVentureSchema } from "@/lib/mobile/contracts";
import { slugifyVentureName } from "@/lib/ventures";

/**
 * GET /api/v1/mobile/ventures — List the signed-in builder's canonical ventures.
 * POST /api/v1/mobile/ventures — Create a venture draft via canonical `create_venture_draft` RPC.
 */
export const Route = createFileRoute("/api/v1/mobile/ventures")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const ventures = await api.loadUserVenturesForMobile(auth.ctx);
        return api.mobileJson({
          apiVersion: DOT_MOBILE_API_VERSION,
          ventures,
        });
      },

      POST: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return api.mobileError("invalid_json", "Request body must be valid JSON.", 400);
        }

        const parsed = mobileCreateVentureSchema.safeParse(rawBody);
        if (!parsed.success) {
          return api.mobileError(
            "validation_error",
            parsed.error.issues[0]?.message || "Invalid venture payload.",
            400,
          );
        }

        const data = parsed.data;
        const baseSlug = slugifyVentureName(data.name);
        const suffix = Math.random().toString(36).slice(2, 6);
        const slug = `${baseSlug}-${suffix}`;

        const { data: ventureId, error } = await auth.ctx.supabase.rpc("create_venture_draft", {
          _name: data.name,
          _slug: slug,
          _sector: data.sector,
          _stage: data.stage,
          _country: data.country ?? undefined,
          _city: data.city ?? undefined,
          _tagline: data.tagline ?? undefined,
          _description: data.description ?? undefined,
          _business_model: data.businessModel ?? undefined,
          _website_url: data.websiteUrl ?? undefined,
          _logo_url: undefined,
        });

        if (error) {
          if (error.code === "23505") {
            return api.mobileError(
              "slug_conflict",
              "A venture with a similar identifier already exists. Please try again.",
              409,
            );
          }
          return api.mobileError("create_venture_failed", error.message, 400);
        }

        const ventures = await api.loadUserVenturesForMobile(auth.ctx);
        return api.mobileJson(
          {
            apiVersion: DOT_MOBILE_API_VERSION,
            ventureId: String(ventureId),
            ventures,
          },
          201,
        );
      },
    },
  },
});
