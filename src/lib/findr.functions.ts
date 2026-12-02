import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createAssetListingSchema } from "./findr";
import { slugifyVentureName } from "./ventures";
import { createAurionServerAdapter } from "./aurion/adapter";
import { DEFAULT_FEATURE_FLAGS, resolveFeatureFlags } from "./feature-flags";
import { enqueuePingEvent } from "./ping/service";

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("Could not find the table")) ||
    Boolean(err.message?.includes("does not exist"))
  );
}

/**
 * Dual-category FINDR discovery feed:
 * - Published Ventures from canonical `public.ventures`
 * - Published Asset Listings from `public.findr_asset_listings`
 * - Caller's Watchlist entries from `public.findr_watchlist`
 * Gracefully handles environments where migration 0009 or 0010 is pending.
 */
export const listFindrMarketplaceFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId } = context;

    const [venturesRes, assetsRes, watchlistRes, enquiriesRes] = await Promise.all([
      supabaseAdmin
        .from("ventures")
        .select(
          "id, slug, name, logo_url, tagline, sector, country, city, stage, business_model, lifecycle_status, published_at, owner_id",
        )
        .eq("lifecycle_status", "published")
        .order("published_at", { ascending: false })
        .limit(100),
      (supabaseAdmin as any)
        .from("findr_asset_listings")
        .select(
          "id, slug, title, asset_category, listing_intent, summary, location_country, location_city, valuation_basis, asking_amount_usd, cover_image_url, dossier_payload, lifecycle_status, verification_status, visibility_tier, aurion_asset_id, aurion_offering_id, published_at, owner_id",
        )
        .eq("lifecycle_status", "published")
        .order("published_at", { ascending: false })
        .limit(100),
      (supabaseAdmin as any)
        .from("findr_watchlist")
        .select("id, listing_type, listing_id, created_at")
        .eq("user_id", userId),
      (supabaseAdmin as any)
        .from("findr_enquiries")
        .select("id, listing_type, listing_id, listing_title, enquiry_type, status, message, response_note, created_at, sender_id, recipient_id")
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const venturesReady = !isMissingTableError(venturesRes.error);
    const assetsReady = !isMissingTableError(assetsRes.error);

    return {
      venturesReady,
      assetsReady,
      ventures: venturesReady ? (venturesRes.data ?? []) : [],
      assets: assetsReady ? (assetsRes.data ?? []) : [],
      watchlist: !isMissingTableError(watchlistRes.error) ? (watchlistRes.data ?? []) : [],
      enquiries: !isMissingTableError(enquiriesRes.error) ? (enquiriesRes.data ?? []) : [],
    };
  });

export const toggleFindrWatchlistFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        listingType: z.enum(["venture", "asset"]),
        listingId: z.string().uuid(),
      })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: existing, error: findErr } = await (supabase as any)
      .from("findr_watchlist")
      .select("id")
      .eq("user_id", context.userId)
      .eq("listing_type", data.listingType)
      .eq("listing_id", data.listingId)
      .maybeSingle();

    if (findErr) {
      if (isMissingTableError(findErr)) {
        throw new Error("Watchlist migration 0010 is pending deployment.");
      }
      throw new Error(findErr.message);
    }

    if (existing) {
      const { error: delErr } = await (supabase as any)
        .from("findr_watchlist")
        .delete()
        .eq("id", existing.id);
      if (delErr) throw new Error(delErr.message);
      return { saved: false };
    }

    const { error: insErr } = await (supabase as any).from("findr_watchlist").insert({
      user_id: context.userId,
      listing_type: data.listingType,
      listing_id: data.listingId,
    });
    if (insErr) throw new Error(insErr.message);
    return { saved: true };
  });

export const createFindrEnquiryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        listingType: z.enum(["venture", "asset"]),
        listingId: z.string().uuid(),
        recipientId: z.string().uuid(),
        listingTitle: z.string().trim().min(1).max(160),
        enquiryType: z
          .enum(["investment", "partnership", "dossier_access", "capital_partner", "general"])
          .default("general"),
        message: z.string().trim().min(10).max(2000),
      })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    if (data.recipientId === context.userId) {
      throw new Error("You cannot send an enquiry to your own listing.");
    }
    const { supabase } = context;
    const { data: row, error } = await (supabase as any)
      .from("findr_enquiries")
      .insert({
        sender_id: context.userId,
        recipient_id: data.recipientId,
        listing_type: data.listingType,
        listing_id: data.listingId,
        listing_title: data.listingTitle,
        enquiry_type: data.enquiryType,
        message: data.message,
      })
      .select("id")
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        throw new Error("Enquiries migration 0010 is pending deployment.");
      }
      throw new Error(error.message);
    }
    return { id: row.id };
  });

export const createAssetListingDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => createAssetListingSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const baseSlug = slugifyVentureName(data.title);
    const suffix = Math.random().toString(36).slice(2, 6);
    const slug = `${baseSlug.slice(0, 88)}-${suffix}`;

    const { data: inserted, error } = await (supabase as any)
      .from("findr_asset_listings")
      .insert({
        owner_id: context.userId,
        slug,
        title: data.title,
        asset_category: data.assetCategory,
        listing_intent: data.listingIntent,
        summary: data.summary,
        location_country: data.locationCountry || null,
        location_city: data.locationCity || null,
        valuation_basis: data.valuationBasis || null,
        asking_amount_usd: data.askingAmountUsd ?? null,
        dossier_payload: data.dossierPayload,
        lifecycle_status: "draft",
        verification_status: "dossier_submitted",
      })
      .select("id, slug")
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        throw new Error("Asset listings migration 0010 is pending deployment.");
      }
      throw new Error(error.message);
    }

    return inserted;
  });

/**
 * Unified server read for Wallet overview:
 * combines AURION fail-closed multi-asset capability status with DOT wallet flags.
 */
export const getUnifiedWalletContextFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: flagRows } = await supabase
      .from("platform_feature_flags")
      .select("key, enabled");

    const flags = flagRows
      ? resolveFeatureFlags(flagRows, process.env)
      : { ...DEFAULT_FEATURE_FLAGS };

    const aurion = createAurionServerAdapter(process.env, {
      walletEnabled: flags.aurion_wallet_enabled,
      investorEnabled: flags.aurion_investor_enabled,
    });

    const [walletSnapshot, positions] = await Promise.all([
      aurion.getWalletSnapshot(userId),
      aurion.getInvestorPositions(userId),
    ]);

    return {
      supportedAssets: aurion.getSupportedAssetCatalog(),
      aurionWallet: walletSnapshot,
      aurionPositions: positions,
      flags,
    };
  });

/**
 * Venture milestones CRUD for the Build Workspace (Part 4).
 */
export const listVentureMilestonesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ ventureId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows, error } = await (supabase as any)
      .from("venture_milestones")
      .select("*")
      .eq("venture_id", data.ventureId)
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingTableError(error)) return { schemaReady: false, milestones: [] };
      throw new Error(error.message);
    }
    return { schemaReady: true, milestones: rows ?? [] };
  });

export const upsertVentureMilestoneFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        ventureId: z.string().uuid(),
        milestoneId: z.string().uuid().optional(),
        title: z.string().trim().min(2).max(160),
        category: z
          .enum(["product", "traction", "revenue", "legal", "hiring", "fundraising", "other"])
          .default("product"),
        status: z.enum(["planned", "in_progress", "completed", "blocked"]).default("planned"),
        targetDate: z.string().trim().max(20).optional().nullable(),
        evidenceUrl: z
          .string()
          .trim()
          .optional()
          .nullable()
          .refine((v) => !v || v.startsWith("https://"), "Evidence URL must use https://"),
        evidenceNote: z.string().trim().max(500).optional().nullable(),
        visibility: z.enum(["private", "investor", "public"]).default("investor"),
      })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const payload = {
      venture_id: data.ventureId,
      title: data.title,
      category: data.category,
      status: data.status,
      target_date: data.targetDate || null,
      completed_at: data.status === "completed" ? new Date().toISOString() : null,
      evidence_url: data.evidenceUrl || null,
      evidence_note: data.evidenceNote || null,
      visibility: data.visibility,
      created_by: context.userId,
    };

    if (data.milestoneId) {
      const { error } = await (supabase as any)
        .from("venture_milestones")
        .update(payload)
        .eq("id", data.milestoneId)
        .eq("venture_id", data.ventureId);
      if (error) throw new Error(error.message);
      return { id: data.milestoneId };
    }

    const { data: inserted, error } = await (supabase as any)
      .from("venture_milestones")
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        throw new Error("Venture milestones migration 0010 is pending deployment.");
      }
      throw new Error(error.message);
    }
    if (data.status === "completed") {
      await enqueuePingEvent({
        eventType: "venture.milestone_approved",
        entityId: inserted.id,
        idempotencyKey: `milestone:${inserted.id}:completed`,
        payload: {
          venture_id: data.ventureId,
          milestone_id: inserted.id,
          title: data.title,
          category: data.category,
          visibility: data.visibility,
        },
      });
    }
    return { id: inserted.id };
  });

export const deleteVentureMilestoneFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ ventureId: z.string().uuid(), milestoneId: z.string().uuid() })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await (supabase as any)
      .from("venture_milestones")
      .delete()
      .eq("id", data.milestoneId)
      .eq("venture_id", data.ventureId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listMyNotificationsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await (supabase as any)
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      if (isMissingTableError(error)) return { schemaReady: false, notifications: [] };
      throw new Error(error.message);
    }
    return { schemaReady: true, notifications: data ?? [] };
  });

export const markNotificationReadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await (supabase as any)
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
