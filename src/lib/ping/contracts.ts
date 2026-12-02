import { z } from "zod";

export const PING_API_VERSION = "v1" as const;

/**
 * Controlled DOT -> Ping Event Catalogue (Part B4).
 * Only events corresponding to real DOT application workflows are permitted.
 * Ping never becomes a competing source of truth for DOT ventures, ownership, or financial records.
 */
export const PING_CONTROLLED_EVENTS = [
  "user.account_linked",
  "user.account_unlinked",
  "venture.created",
  "venture.updated",
  "venture.milestone_approved",
  "venture.published",
  "opportunity.published",
  "application.submitted",
  "application.status_changed",
  "learning.enrolled",
  "learning.completed",
  "notification.created",
  // Preserved community sync events from 0007
  "community.created",
  "community.updated",
  "community.leader_changed",
  "member.joined",
  "member.left",
] as const;

export type PingControlledEventType = (typeof PING_CONTROLLED_EVENTS)[number];

/** Backward-compatible alias */
export const PING_OUTBOX_EVENTS = PING_CONTROLLED_EVENTS;
export type PingOutboxEvent = PingControlledEventType;

/** Ping -> DOT: completes an identity link. Signed with PING_WEBHOOK_SECRET. */
export const linkCallbackSchema = z.object({
  state: z.string().min(10).max(2048),
  ping_user_id: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[A-Za-z0-9_:\-.]+$/),
  consent_version: z.string().min(1).max(32).optional().default("v1"),
});
export type LinkCallback = z.infer<typeof linkCallbackSchema>;

/** Ping -> DOT inbound webhook envelope (strictly bounded, never modifies financial/venture truth). */
export const webhookEnvelopeSchema = z.object({
  id: z.string().min(1).max(200),
  type: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9_.]+$/),
  api_version: z.string().max(16).optional().default("v1"),
  ping_user_id: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[A-Za-z0-9_:\-.]+$/)
    .optional(),
  data: z.record(z.string().max(64), z.union([z.string().max(300), z.number(), z.boolean(), z.null()])).optional(),
});
export type PingWebhookEnvelope = z.infer<typeof webhookEnvelopeSchema>;

/** User notification preferences schema (Part B3) */
export const notificationPreferencesSchema = z.object({
  ping_notifications_enabled: z.boolean(),
  venture_reviews: z.boolean(),
  milestone_approvals: z.boolean(),
  application_updates: z.boolean(),
  opportunity_alerts: z.boolean(),
  learning_reminders: z.boolean(),
  investment_enquiries: z.boolean(),
});
export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  ping_notifications_enabled: true,
  venture_reviews: true,
  milestone_approvals: true,
  application_updates: true,
  opportunity_alerts: true,
  learning_reminders: true,
  investment_enquiries: true,
};

/** Confidential fields that MUST NEVER be emitted in Ping event payloads or notification previews */
const FORBIDDEN_PAYLOAD_KEYS = new Set([
  "password",
  "token",
  "access_token",
  "refresh_token",
  "secret",
  "private_key",
  "seed_phrase",
  "balance",
  "naira_amount",
  "usd_amount",
  "monthly_revenue_usd",
  "asking_amount_usd",
  "valuation",
  "current_valuation",
  "potential_valuation",
  "email",
  "phone",
  "public_contact",
  "review_feedback",
]);

/**
 * Strips any confidential financial, auth, or contact field before queueing outbound Ping events.
 */
export function sanitizePingEventPayload(
  raw: Record<string, unknown>,
): Record<string, string | number | boolean | null> {
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, val] of Object.entries(raw)) {
    const lower = key.toLowerCase();
    if (
      FORBIDDEN_PAYLOAD_KEYS.has(lower) ||
      lower.includes("secret") ||
      lower.includes("token") ||
      lower.includes("password") ||
      lower.includes("revenue") ||
      lower.includes("balance") ||
      lower.includes("valuation")
    ) {
      continue;
    }
    if (
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean" ||
      val === null
    ) {
      clean[key] = typeof val === "string" ? val.slice(0, 280) : val;
    }
  }
  return clean;
}

export type PingConnectionStatus =
  | { state: "not_configured"; canStart: false }
  | { state: "linked"; linkedAt: string; pingUserId: string; canUnlink: true }
  | { state: "not_linked"; canStart: boolean };

export interface PingAdminSummary {
  config: { state: string; present: Record<string, boolean>; problems: string[] };
  linked_accounts: number;
  mapped_hubs: number;
  outbox_pending: number;
  outbox_failed: number;
  last_successful_sync: string | null;
  webhooks_received: number;
  recent_errors: { event_type: string; last_error: string; retry_count: number; created_at: string }[];
}
