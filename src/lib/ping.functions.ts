import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { evaluatePingConfig } from "./ping/config";
import { createLinkState, sha256Hex } from "./ping/state";
import { enqueuePingEvent } from "./ping/service";
import { buildPingDeepLink } from "./ping/deep-links";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  notificationPreferencesSchema,
  type NotificationPreferences,
  type PingAdminSummary,
  type PingConnectionStatus,
} from "./ping/contracts";

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

export const getMyPingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PingConnectionStatus> => {
    const { status } = evaluatePingConfig(process.env);
    const { data } = await context.supabase
      .from("ping_identity_links")
      .select("linked_at, ping_user_id")
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();

    if (data) {
      return {
        state: "linked",
        linkedAt: data.linked_at,
        pingUserId: data.ping_user_id,
        canUnlink: true,
      };
    }
    if (status.state !== "configured") {
      return { state: "not_configured", canStart: false };
    }
    return { state: "not_linked", canStart: true };
  });

/**
 * Issues a one-time signed state for the Ping account-link handshake (Part B1).
 * Never exposes Supabase session tokens in URLs or logs.
 */
export const startPingLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { config } = evaluatePingConfig(process.env);
    if (!config) return { ok: false as const, reason: "not_configured" as const };

    const { token, nonce, expiresAt } = await createLinkState(
      config.linkStateSecret,
      context.userId,
    );
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("ping_link_states").insert({
      user_id: context.userId,
      nonce_hash: await sha256Hex(nonce),
      expires_at: new Date(expiresAt * 1000).toISOString(),
    });
    if (error) {
      console.error("ping_link_states insert", error);
      return { ok: false as const, reason: "error" as const };
    }

    const authorizeUrl = new URL("/connect/dot", config.baseUrl);
    authorizeUrl.searchParams.set("state", token);

    return {
      ok: true as const,
      authorizeUrl: authorizeUrl.toString(),
      expiresAt,
    };
  });

/**
 * Explicit user-initiated Ping account unlinking (Part B1).
 * Preserves audit trail and enqueues `user.account_unlinked` outbox event.
 */
export const unlinkPingAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ reason: z.string().trim().max(240).optional() })
      .optional()
      .parse(unwrapPayload(d)),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("ping_identity_links")
      .select("id, ping_user_id")
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);
    if (!existing) return { ok: true as const, unlinked: false };

    const { error: updErr } = await (supabaseAdmin as any)
      .from("ping_identity_links")
      .update({
        status: "revoked",
        unlinked_at: new Date().toISOString(),
        unlink_reason: data?.reason ?? "User requested unlink",
      })
      .eq("id", existing.id);

    if (updErr) throw new Error(updErr.message);

    await enqueuePingEvent({
      eventType: "user.account_unlinked",
      entityId: context.userId,
      idempotencyKey: `unlink:${existing.id}:${Date.now()}`,
      payload: {
        dot_user_id: context.userId,
        ping_user_id: existing.ping_user_id,
      },
    });

    return { ok: true as const, unlinked: true };
  });

/**
 * User-controlled Ping notification preferences (Part B3).
 */
export const getNotificationPreferencesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<NotificationPreferences> => {
    const { data, error } = await (context.supabase as any)
      .from("notification_preferences")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (error || !data) {
      return { ...DEFAULT_NOTIFICATION_PREFERENCES };
    }
    return notificationPreferencesSchema.parse({
      ping_notifications_enabled: Boolean(data.ping_notifications_enabled),
      venture_reviews: Boolean(data.venture_reviews),
      milestone_approvals: Boolean(data.milestone_approvals),
      application_updates: Boolean(data.application_updates),
      opportunity_alerts: Boolean(data.opportunity_alerts),
      learning_reminders: Boolean(data.learning_reminders),
      investment_enquiries: Boolean(data.investment_enquiries),
    });
  });

export const updateNotificationPreferencesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => notificationPreferencesSchema.parse(unwrapPayload(d)))
  .handler(async ({ data, context }) => {
    const { error } = await (context.supabase as any)
      .from("notification_preferences")
      .upsert(
        {
          user_id: context.userId,
          ...data,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") {
        throw new Error("Notification preferences migration 0011 is pending deployment.");
      }
      throw new Error(error.message);
    }
    return { ok: true as const, preferences: data };
  });

/**
 * Generates a strictly public-safe share preview + deep link for sharing a published venture
 * or approved milestone on Ping (Part B3 — never exposes private financials or contacts).
 */
export const buildPingSharePayloadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        kind: z.enum(["venture", "milestone"]),
        slug: z.string().min(1).max(120),
        title: z.string().trim().min(1).max(160),
        summary: z.string().trim().max(240).optional(),
        origin: z.string().url(),
      })
      .parse(unwrapPayload(d)),
  )
  .handler(async ({ data }) => {
    const deepLink = buildPingDeepLink({
      origin: data.origin,
      destination: `/venture/${data.slug}`,
      campaign: data.kind === "milestone" ? "ping_milestone_share" : "ping_venture_share",
    });

    return {
      deepLink,
      shareText:
        data.kind === "milestone"
          ? `Milestone update on DOT: ${data.title}${data.summary ? ` — ${data.summary}` : ""}`
          : `Discover ${data.title} on DOT${data.summary ? ` — ${data.summary}` : ""}`,
    };
  });

export const getCommunityPingHubStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { status } = evaluatePingConfig(process.env);
    const { data: hub } = await context.supabase.rpc("get_ping_hub_status", {
      _community_id: data.id,
    });
    return {
      configured: status.state === "configured",
      hub: (hub as string | null) ?? "not_connected",
    };
  });

export const getPingAdminSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PingAdminSummary> => {
    const { data, error } = await context.supabase.rpc("ping_integration_admin_summary");
    if (error)
      throw new Error(
        error.message.includes("Not authorized")
          ? "Not authorized"
          : "Ping status could not be loaded.",
      );
    const { status } = evaluatePingConfig(process.env);
    return { ...(data as Omit<PingAdminSummary, "config">), config: status };
  });
