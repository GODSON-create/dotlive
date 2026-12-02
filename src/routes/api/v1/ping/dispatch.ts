import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";
import { evaluatePingConfig } from "@/lib/ping/config";
import { PING_API_VERSION } from "@/lib/ping/contracts";
import { dispatchPendingPingOutbox } from "@/lib/ping/service";

/**
 * POST /api/v1/ping/dispatch
 * Internal scheduler / worker trigger authenticated via constant-time `x-ping-dispatch-secret`.
 * Delivers pending `ping_outbox` events with HMAC signatures, idempotency keys,
 * exponential retry backoff, and dead-lettering after 5 failed attempts.
 */
export const Route = createFileRoute("/api/v1/ping/dispatch")({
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

        const provided = (request.headers.get("x-ping-dispatch-secret") ?? "").trim();
        const expected = config.dispatchSecret;
        const a = Buffer.from(provided);
        const b = Buffer.from(expected);
        if (a.length !== b.length || !timingSafeEqual(a, b)) {
          return Response.json(
            { api_version: PING_API_VERSION, error: "unauthorized" },
            { status: 401 },
          );
        }

        const result = await dispatchPendingPingOutbox(25);
        return Response.json({
          api_version: PING_API_VERSION,
          ...result,
        });
      },
    },
  },
});
