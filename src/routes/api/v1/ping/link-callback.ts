import { createFileRoute } from "@tanstack/react-router";
import { evaluatePingConfig } from "@/lib/ping/config";
import { sha256Hex, verifyLinkState, verifyRequestSignature } from "@/lib/ping/state";
import { linkCallbackSchema, PING_API_VERSION } from "@/lib/ping/contracts";
import { checkPingRateLimit, enqueuePingEvent } from "@/lib/ping/service";

/**
 * POST /api/v1/ping/link-callback
 * Versioned, HMAC-SHA256 authenticated callback completing cross-platform Ping <-> DOT
 * account linking atomically via `complete_ping_identity_link`.
 * - Links strictly by signed one-time DOT UUID state (never by email or username)
 * - Prevents duplicate account linking across different DOT users
 * - Emits `user.account_linked` event to `ping_outbox`
 */
export const Route = createFileRoute("/api/v1/ping/link-callback")({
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
        const rate = checkPingRateLimit(`ping:link-callback:${ip}`, 30, 60_000);
        if (!rate.allowed) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "rate_limited" },
            { status: 429 },
          );
        }

        const raw = await request.text();
        if (raw.length > 32_000) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "payload_too_large" },
            { status: 413 },
          );
        }

        const okSig = await verifyRequestSignature(
          config.webhookSecret,
          request.headers.get("x-ping-timestamp"),
          request.headers.get("x-ping-signature"),
          raw,
        );
        if (!okSig) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "invalid_signature" },
            { status: 401 },
          );
        }

        let body;
        try {
          body = linkCallbackSchema.parse(JSON.parse(raw));
        } catch {
          return Response.json(
            { api_version: PING_API_VERSION, error: "invalid_body" },
            { status: 400 },
          );
        }

        const check = await verifyLinkState(config.linkStateSecret, body.state);
        if (!check.ok) {
          return Response.json(
            { api_version: PING_API_VERSION, error: `state_${check.reason}` },
            { status: 400 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const nonceHash = await sha256Hex(check.payload.n);

        // Prefer atomic SQL RPC from 0011 when deployed; fall back gracefully if 0011 pending
        const { data: rpcRes, error: rpcErr } = await (supabaseAdmin as any).rpc(
          "complete_ping_identity_link",
          {
            _user_id: check.payload.u,
            _nonce_hash: nonceHash,
            _ping_user_id: body.ping_user_id,
            _consent_version: body.consent_version,
          },
        );

        if (!rpcErr && rpcRes) {
          if (!rpcRes.ok) {
            const status =
              rpcRes.error === "ping_account_already_linked" ||
              rpcRes.error === "state_replayed_or_expired"
                ? 409
                : 400;
            return Response.json(
              { api_version: PING_API_VERSION, error: rpcRes.error },
              { status },
            );
          }
        } else {
          // Fallback to 0007 tables with duplicate guard before burning nonce
          const { data: dup } = await supabaseAdmin
            .from("ping_identity_links")
            .select("user_id")
            .eq("ping_user_id", body.ping_user_id)
            .eq("status", "active")
            .maybeSingle();

          if (dup && dup.user_id !== check.payload.u) {
            return Response.json(
              { api_version: PING_API_VERSION, error: "ping_account_already_linked" },
              { status: 409 },
            );
          }

          const { data: consumed } = await supabaseAdmin
            .from("ping_link_states")
            .update({ consumed_at: new Date().toISOString() })
            .eq("nonce_hash", nonceHash)
            .eq("user_id", check.payload.u)
            .is("consumed_at", null)
            .gt("expires_at", new Date().toISOString())
            .select("user_id");

          if (!consumed?.length) {
            return Response.json(
              { api_version: PING_API_VERSION, error: "state_replayed_or_expired" },
              { status: 409 },
            );
          }

          const { error: insErr } = await supabaseAdmin.from("ping_identity_links").upsert(
            {
              user_id: check.payload.u,
              ping_user_id: body.ping_user_id,
              status: "active",
              linked_at: new Date().toISOString(),
            },
            { onConflict: "user_id" },
          );
          if (insErr) {
            return Response.json(
              { api_version: PING_API_VERSION, error: "link_failed" },
              { status: 500 },
            );
          }
        }

        await enqueuePingEvent({
          eventType: "user.account_linked",
          entityId: check.payload.u,
          idempotencyKey: `link:${check.payload.u}:${body.ping_user_id}:${nonceHash.slice(0, 12)}`,
          payload: {
            dot_user_id: check.payload.u,
            ping_user_id: body.ping_user_id,
            consent_version: body.consent_version,
          },
        });

        return Response.json({
          ok: true,
          api_version: PING_API_VERSION,
          linked: true,
        });
      },
    },
  },
});
