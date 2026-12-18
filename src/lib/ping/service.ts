import { evaluatePingConfig } from "./config";
import {
  PING_API_VERSION,
  sanitizePingEventPayload,
  type PingControlledEventType,
} from "./contracts";
import { signRequest } from "./state";

const MAX_RETRY_ATTEMPTS = 5;

/** Simple sliding-window in-memory rate limiter for Ping API endpoints (defense in depth) */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkPingRateLimit(
  bucketKey: string,
  maxRequests = 60,
  windowMs = 60_000,
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const current = rateBuckets.get(bucketKey);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  if (current.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  current.count += 1;
  return { allowed: true, remaining: maxRequests - current.count };
}

export function computeNextRetryDate(retryCount: number, now = new Date()): Date {
  // Exponential backoff: 1m, 2m, 4m, 8m, 16m
  const delayMinutes = Math.min(60, Math.pow(2, Math.max(0, retryCount)));
  return new Date(now.getTime() + delayMinutes * 60_000);
}

/**
 * Enqueues a sanitized, idempotent event into `public.ping_outbox`.
 * Gracefully no-ops if migration 0007/0011 has not been applied yet.
 */
export async function enqueuePingEvent(params: {
  eventType: PingControlledEventType;
  entityId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: boolean; duplicate?: boolean }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sanitized = sanitizePingEventPayload(params.payload);

    const { error } = await (supabaseAdmin as any).from("ping_outbox").insert({
      event_type: params.eventType,
      entity_id: params.entityId,
      payload: sanitized,
      status: "pending",
      retry_count: 0,
      idempotency_key: params.idempotencyKey,
      payload_version: PING_API_VERSION,
      next_attempt_at: new Date().toISOString(),
    });

    if (error) {
      if (error.code === "23505") return { ok: true, duplicate: true };
      return { ok: false };
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/**
 * Dispatches pending `ping_outbox` rows to Ping with HMAC-SHA256 signatures,
 * idempotency headers, exponential retry backoff, and dead-lettering after MAX_RETRY_ATTEMPTS.
 */
export async function dispatchPendingPingOutbox(
  batchSize = 25,
): Promise<{
  ok: boolean;
  reason?: string;
  processed: number;
  delivered: number;
  retried: number;
  deadLettered: number;
}> {
  const { config } = evaluatePingConfig(process.env);
  if (!config) {
    return {
      ok: false,
      reason: "ping_not_configured",
      processed: 0,
      delivered: 0,
      retried: 0,
      deadLettered: 0,
    };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const nowIso = new Date().toISOString();

  const { data: rows, error } = await (supabaseAdmin as any)
    .from("ping_outbox")
    .select("*")
    .eq("status", "pending")
    .lte("next_attempt_at", nowIso)
    .order("created_at", { ascending: true })
    .limit(batchSize);

  if (error || !rows?.length) {
    return { ok: !error, processed: 0, delivered: 0, retried: 0, deadLettered: 0 };
  }

  let delivered = 0;
  let retried = 0;
  let deadLettered = 0;

  for (const row of rows as Array<{
    id: string;
    event_type: string;
    entity_id: string;
    payload: Record<string, unknown>;
    retry_count: number;
    idempotency_key?: string | null;
  }>) {
    const envelope = JSON.stringify({
      id: row.id,
      api_version: PING_API_VERSION,
      type: row.event_type,
      entity_id: row.entity_id,
      idempotency_key: row.idempotency_key ?? row.id,
      data: sanitizePingEventPayload(row.payload ?? {}),
      sent_at: new Date().toISOString(),
    });

    const ts = Math.floor(Date.now() / 1000);
    const sig = await signRequest(config.webhookSecret, ts, envelope);

    try {
      const res = await fetch(`${config.baseUrl}/api/v1/dot/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
          "x-dot-timestamp": String(ts),
          "x-dot-signature": sig,
          "x-dot-idempotency-key": row.idempotency_key ?? row.id,
        },
        body: envelope,
      });

      if (res.ok) {
        await (supabaseAdmin as any)
          .from("ping_outbox")
          .update({
            status: "delivered",
            delivered_at: new Date().toISOString(),
            last_error: null,
          })
          .eq("id", row.id);
        delivered += 1;
      } else {
        const nextRetry = (row.retry_count ?? 0) + 1;
        const dead = nextRetry >= MAX_RETRY_ATTEMPTS;
        await (supabaseAdmin as any)
          .from("ping_outbox")
          .update({
            status: dead ? "failed" : "pending",
            retry_count: nextRetry,
            last_error: `HTTP ${res.status}`,
            next_attempt_at: computeNextRetryDate(nextRetry).toISOString(),
            dead_lettered_at: dead ? new Date().toISOString() : null,
          })
          .eq("id", row.id);
        if (dead) deadLettered += 1;
        else retried += 1;
      }
    } catch (err) {
      const nextRetry = (row.retry_count ?? 0) + 1;
      const dead = nextRetry >= MAX_RETRY_ATTEMPTS;
      await (supabaseAdmin as any)
        .from("ping_outbox")
        .update({
          status: dead ? "failed" : "pending",
          retry_count: nextRetry,
          last_error: err instanceof Error ? err.message.slice(0, 240) : "Network error",
          next_attempt_at: computeNextRetryDate(nextRetry).toISOString(),
          dead_lettered_at: dead ? new Date().toISOString() : null,
        })
        .eq("id", row.id);
      if (dead) deadLettered += 1;
      else retried += 1;
    }
  }

  return {
    ok: true,
    processed: rows.length,
    delivered,
    retried,
    deadLettered,
  };
}
