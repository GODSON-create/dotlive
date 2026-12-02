import { createFileRoute } from "@tanstack/react-router";
import { evaluatePingConfig } from "@/lib/ping/config";
import { verifyRequestSignature } from "@/lib/ping/state";
import { PING_API_VERSION, webhookEnvelopeSchema } from "@/lib/ping/contracts";
import { checkPingRateLimit } from "@/lib/ping/service";

/**
 * POST /api/v1/ping/webhook
 * Signed Ping -> DOT event receiver with rate limiting, 64KB cap, idempotent
 * replay protection (`ping_webhook_events`), and strict least-privilege boundaries:
 * Ping can NEVER modify DOT financial, ownership, or venture truth records.
 */
export const Route = createFileRoute("/api/v1/ping/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { config } = evaluatePingConfig(process.env);
        if (!config) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "ping_not_configured" },
            { status: 503 },
          );
        }

        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
        const rate = checkPingRateLimit(`ping:webhook:${ip}`, 120, 60_000);
        if (!rate.allowed) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "rate_limited" },
            { status: 429 },
          );
        }

        const raw = await request.text();
        if (raw.length > 64_000) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "too_large" },
            { status: 413 },
          );
        }

        const ok = await verifyRequestSignature(
          config.webhookSecret,
          request.headers.get("x-ping-timestamp"),
          request.headers.get("x-ping-signature"),
          raw,
        );
        if (!ok) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "invalid_signature" },
            { status: 401 },
          );
        }

        let evt;
        try {
          evt = webhookEnvelopeSchema.parse(JSON.parse(raw));
        } catch {
          return Response.json(
            { api_version: PING_API_VERSION, error: "invalid_body" },
            { status: 400 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Record event idempotently first (duplicate delivery returns 200 duplicate: true)
        const { error: logErr } = await supabaseAdmin.from("ping_webhook_events").insert({
          external_event_id: evt.id,
          event_type: evt.type,
          status: "received",
          metadata: { api_version: evt.api_version },
        });
        if (logErr?.code === "23505") {
          return Response.json({
            ok: true,
            api_version: PING_API_VERSION,
            duplicate: true,
          });
        }
        if (logErr) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "store_failed" },
            { status: 500 },
          );
        }

        // Strict allowlisted inbound handlers — zero mutations to financial/venture/ownership records
        let outcome = "ignored";
        if (evt.type === "ping.user.unlinked" && evt.ping_user_id) {
          await (supabaseAdmin as any)
            .from("ping_identity_links")
            .update({
              status: "revoked",
              unlinked_at: new Date().toISOString(),
              unlink_reason: "Unlinked from Ping",
            })
            .eq("ping_user_id", evt.ping_user_id)
            .eq("status", "active");
          outcome = "processed";
        } else if (evt.type === "ping.hub.synced") {
          outcome = "processed";
        }

        await supabaseAdmin
          .from("ping_webhook_events")
          .update({ status: outcome })
          .eq("external_event_id", evt.id);

        return Response.json({
          ok: true,
          api_version: PING_API_VERSION,
          status: outcome,
        });
      },
    },
  },
});
