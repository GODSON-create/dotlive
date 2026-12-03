import { createFileRoute } from "@tanstack/react-router";
import {
  DOT_MOBILE_API_VERSION,
  mobileGriotPromptSchema,
  type MobileGriotReplyResponse,
  type MobileGriotStatusResponse,
} from "@/lib/mobile/contracts";

/**
 * GET /api/v1/mobile/griot — GRIOT AI readiness status + context-aware builder prompts.
 * POST /api/v1/mobile/griot — Authenticated proxy to external GRIOT AI service when configured.
 */
export const Route = createFileRoute("/api/v1/mobile/griot")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const griot = await import("@/lib/mobile/griot.server");

        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const [identity, flags, ventures] = await Promise.all([
          api.loadMobileIdentity(auth.ctx),
          api.loadMobileFeatureFlags(),
          api.loadUserVenturesForMobile(auth.ctx),
        ]);

        const config = griot.evaluateGriotConfig(process.env, flags.griot_enabled);
        const primaryVenture = ventures[0] ?? null;

        const payload: MobileGriotStatusResponse = {
          apiVersion: DOT_MOBILE_API_VERSION,
          enabled: config.enabled,
          configured: config.configured,
          state: config.state,
          message: config.message,
          capabilities: [
            "Venture model & market stress-testing",
            "Customer discovery & validation sprint plans",
            "AI automation workflow design",
            "Learning guidance tailored to venture stage",
            "Milestone & investor readiness checklists",
          ],
          suggestedPrompts: griot.buildContextualGriotPrompts({
            activeRole: identity.activeRole,
            primaryVentureName: primaryVenture?.name ?? null,
            primaryVentureStage: primaryVenture?.stage ?? null,
            industry: identity.profile.industry ?? primaryVenture?.sector ?? null,
          }),
        };

        return api.mobileJson(payload);
      },

      POST: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const griot = await import("@/lib/mobile/griot.server");

        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return api.mobileError("invalid_json", "Request body must be valid JSON.", 400);
        }

        const parsed = mobileGriotPromptSchema.safeParse(rawBody);
        if (!parsed.success) {
          return api.mobileError(
            "validation_error",
            parsed.error.issues[0]?.message || "Invalid GRIOT prompt.",
            400,
          );
        }

        const [identity, flags, ventures] = await Promise.all([
          api.loadMobileIdentity(auth.ctx),
          api.loadMobileFeatureFlags(),
          api.loadUserVenturesForMobile(auth.ctx),
        ]);

        const config = griot.evaluateGriotConfig(process.env, flags.griot_enabled);
        if (!config.configured || !config.baseUrl || !config.apiKey) {
          const unavailable: MobileGriotReplyResponse = {
            apiVersion: DOT_MOBILE_API_VERSION,
            configured: false,
            reply: null,
            error: config.message,
          };
          return api.mobileJson(unavailable, 503);
        }

        const venture = parsed.data.ventureId
          ? (ventures.find((v) => v.id === parsed.data.ventureId) ?? null)
          : (ventures[0] ?? null);

        try {
          const upstream = await fetch(`${config.baseUrl}/v1/assist`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${config.apiKey}`,
            },
            body: JSON.stringify({
              userId: auth.ctx.userId,
              dotId: identity.profile.dotId,
              role: identity.activeRole,
              contextType: parsed.data.contextType,
              venture: venture
                ? {
                    id: venture.id,
                    name: venture.name,
                    sector: venture.sector,
                    stage: venture.stage,
                    tagline: venture.tagline,
                  }
                : null,
              prompt: parsed.data.prompt,
            }),
          });

          if (!upstream.ok) {
            return api.mobileError(
              "griot_upstream_error",
              `GRIOT AI service returned status ${upstream.status}.`,
              502,
            );
          }

          const json = (await upstream.json()) as { reply?: string; message?: string };
          const replyPayload: MobileGriotReplyResponse = {
            apiVersion: DOT_MOBILE_API_VERSION,
            configured: true,
            reply: json.reply ?? json.message ?? null,
          };
          return api.mobileJson(replyPayload);
        } catch {
          return api.mobileError(
            "griot_unreachable",
            "Unable to reach the configured GRIOT AI service right now.",
            502,
          );
        }
      },
    },
  },
});
