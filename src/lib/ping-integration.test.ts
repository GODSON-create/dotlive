import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createLinkState,
  sha256Hex,
  signRequest,
  verifyLinkState,
  verifyRequestSignature,
} from "./ping/state";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  PING_CONTROLLED_EVENTS,
  linkCallbackSchema,
  notificationPreferencesSchema,
  sanitizePingEventPayload,
  webhookEnvelopeSchema,
} from "./ping/contracts";
import { buildPingDeepLink, sanitizeInternalDestination } from "./ping/deep-links";
import { checkPingRateLimit, computeNextRetryDate } from "./ping/service";
import { AURION_SUPPORTED_ASSETS, ILLIQUID_ASSET_CLASSES } from "./aurion/contracts";

const TEST_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef";

describe("Part B5 — Ping x DOT Account Linking, Cryptography & Replay Protection", () => {
  it("issues and verifies signed one-time link states and rejects tampered or expired tokens", async () => {
    const now = 1_750_000_000;
    const issued = await createLinkState(TEST_SECRET, "user-uuid-123", now);
    expect(issued.token).toContain(".");
    expect(await sha256Hex(issued.nonce)).toHaveLength(64);

    const ok = await verifyLinkState(TEST_SECRET, issued.token, now + 60);
    expect(ok).toEqual({
      ok: true,
      payload: { u: "user-uuid-123", n: issued.nonce, e: issued.expiresAt },
    });

    const expired = await verifyLinkState(TEST_SECRET, issued.token, now + 900);
    expect(expired).toEqual({ ok: false, reason: "expired" });

    const tampered = await verifyLinkState(TEST_SECRET, `${issued.token}x`, now + 60);
    expect(tampered).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("verifies HMAC-SHA256 webhook signatures and rejects stale timestamps or altered payloads", async () => {
    const now = 1_750_000_000;
    const body = JSON.stringify({ id: "evt_001", type: "ping.user.unlinked", ping_user_id: "ping_42" });
    const sig = await signRequest(TEST_SECRET, now, body);

    expect(await verifyRequestSignature(TEST_SECRET, String(now), sig, body, now + 30)).toBe(true);
    expect(await verifyRequestSignature(TEST_SECRET, String(now), sig, body + " ", now + 30)).toBe(false);
    expect(await verifyRequestSignature(TEST_SECRET, String(now - 600), sig, body, now)).toBe(false);
  });

  it("validates link callbacks and inbound webhook envelopes strictly", () => {
    expect(
      linkCallbackSchema.parse({
        state: "signed_state_token_example_12345",
        ping_user_id: "ping_usr_99",
      }),
    ).toMatchObject({ ping_user_id: "ping_usr_99", consent_version: "v1" });

    expect(() =>
      webhookEnvelopeSchema.parse({ id: "evt_1", type: "INVALID EVENT!" }),
    ).toThrow();
  });
});

describe("Part B3 & B4 — Privacy Sanitization, Controlled Events, Retries & Deep Links", () => {
  it("strips confidential financial, auth, and contact fields from Ping event payloads", () => {
    const clean = sanitizePingEventPayload({
      venture_id: "v-1",
      title: "Kora Grid",
      monthly_revenue_usd: 45000,
      balance: 99000,
      valuation: 5000000,
      access_token: "secret-jwt",
      email: "founder@example.com",
      public_contact: "private",
      review_feedback: "internal note",
      stage: "Growth",
    });

    expect(clean).toEqual({
      venture_id: "v-1",
      title: "Kora Grid",
      stage: "Growth",
    });
  });

  it("includes all real controlled DOT -> Ping event types and validates notification preferences", () => {
    for (const evt of [
      "user.account_linked",
      "user.account_unlinked",
      "venture.created",
      "venture.published",
      "venture.milestone_approved",
      "application.submitted",
      "learning.enrolled",
      "learning.completed",
      "notification.created",
    ] as const) {
      expect(PING_CONTROLLED_EVENTS).toContain(evt);
    }
    expect(notificationPreferencesSchema.parse(DEFAULT_NOTIFICATION_PREFERENCES)).toEqual(
      DEFAULT_NOTIFICATION_PREFERENCES,
    );
  });

  it("validates deep links, preserves referral attribution, strips tokens, and blocks open redirects", () => {
    expect(sanitizeInternalDestination("/venture/kora-grid?tab=overview&token=leak")).toBe(
      "/venture/kora-grid?tab=overview",
    );
    expect(sanitizeInternalDestination("//evil.com/phish")).toBeNull();
    expect(sanitizeInternalDestination("https://evil.com/steal")).toBeNull();
    expect(sanitizeInternalDestination("javascript:alert(1)")).toBeNull();

    const shareUrl = buildPingDeepLink({
      origin: "https://dot.app",
      destination: "/venture/kora-grid",
      campaign: "ping_venture_share",
    });
    expect(shareUrl).toBe("https://dot.app/venture/kora-grid?ref=ping&campaign=ping_venture_share");
  });

  it("enforces exponential retry backoff and rate limits", () => {
    const t0 = new Date("2026-12-02T00:00:00.000Z");
    expect(computeNextRetryDate(0, t0).getTime() - t0.getTime()).toBe(60_000);
    expect(computeNextRetryDate(3, t0).getTime() - t0.getTime()).toBe(8 * 60_000);

    const key = `test-rate-${Date.now()}`;
    expect(checkPingRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkPingRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkPingRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});

describe("Part B & Part E — Migration 0011 & Dedicated Wallet Asset Contracts", () => {
  const sql0011 = readFileSync(
    resolve(process.cwd(), "drizzle/migrations/0011_ping_api_and_notifications.sql"),
    "utf8",
  );

  it("verifies atomic identity linking, duplicate prevention, notification prefs RLS, and outbox idempotency", () => {
    expect(sql0011).toContain("CREATE TABLE IF NOT EXISTS public.notification_preferences");
    expect(sql0011).toContain("ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;");
    expect(sql0011).toContain("CREATE OR REPLACE FUNCTION public.complete_ping_identity_link");
    expect(sql0011).toContain("ping_account_already_linked");
    expect(sql0011).toContain("idx_ping_outbox_idempotency_key");
    expect(sql0011).toContain("dead_lettered_at");
  });

  it("separates all required liquid currencies/crypto and illiquid ownership classes", () => {
    const liquidSymbols = AURION_SUPPORTED_ASSETS.map((a) => a.symbol);
    expect(liquidSymbols).toEqual(
      expect.arrayContaining(["NGN", "USD", "EUR", "GBP", "BTC", "ETH", "USDT", "AVX"]),
    );
    const illiquidIds = ILLIQUID_ASSET_CLASSES.map((c) => c.id);
    expect(illiquidIds).toEqual(
      expect.arrayContaining([
        "ventures",
        "equity",
        "stocks",
        "land",
        "real_estate",
        "intellectual_property",
        "equipment",
        "infrastructure",
        "loans_receivable",
      ]),
    );
  });
});
