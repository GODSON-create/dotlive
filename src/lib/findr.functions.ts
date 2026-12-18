import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createAssetListingSchema } from "./findr";
import {
  isVentureEditableStatus,
  slugifyVentureName,
  type VentureLifecycleStatus,
} from "./ventures";
import { createAurionServerAdapter } from "./aurion/adapter";
import { DEFAULT_FEATURE_FLAGS, resolveFeatureFlags } from "./feature-flags";
import { enqueuePingEvent } from "./ping/service";

interface PostgrestErrorLike {
  code?: string;
  message?: string;
}

interface DynamicResult<T = unknown> {
  data: T | null;
  error: PostgrestErrorLike | null;
}

interface DynamicQueryBuilder<T = unknown> extends PromiseLike<DynamicResult<T>> {
  select(columns: string): DynamicQueryBuilder<T>;
  insert(values: Record<string, unknown>): DynamicQueryBuilder<T>;
  update(values: Record<string, unknown>): DynamicQueryBuilder<T>;
  delete(): DynamicQueryBuilder<T>;
  eq(column: string, value: unknown): DynamicQueryBuilder<T>;
  or(filters: string): DynamicQueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): DynamicQueryBuilder<T>;
  limit(count: number): DynamicQueryBuilder<T>;
  maybeSingle(): PromiseLike<DynamicResult<T>>;
  single(): PromiseLike<DynamicResult<T>>;
}

interface DynamicClient {
  from<T = unknown>(table: string): DynamicQueryBuilder<T>;
}

function asDynamicDb(client: unknown): DynamicClient {
  return client as DynamicClient;
}

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

function isMissingTableError(err: PostgrestErrorLike | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("Could not find the table")) ||
    Boolean(err.message?.includes("does not exist"))
  );
}

export interface FindrAssetListingRow {
  id: string;
  slug: string;
  title: string;
  asset_category: string;
  listing_intent: string;
  summary: string;
  location_country: string | null;
  location_city: string | null;
  valuation_basis: string | null;
  asking_amount_usd: number | null;
  cover_image_url: string | null;
  dossier_payload: Record<string, string>;
  lifecycle_status: string;
  verification_status: string;
  visibility_tier: string;
  aurion_asset_id: string | null;
  aurion_offering_id: string | null;
  review_feedback?: string | null;
  published_at: string | null;
  created_at?: string;
  updated_at?: string;
  owner_id: string;
}

export interface FindrWatchlistRow {
  id: string;
  listing_type: "venture" | "asset";
  listing_id: string;
  created_at: string;
}

export interface FindrEnquiryRow {
  id: string;
  listing_type: "venture" | "asset";
  listing_id: string;
  listing_title: string;
  enquiry_type: string;
  status: "open" | "responded" | "archived";
  message: string;
  response_note: string | null;
  responded_at: string | null;
  created_at: string;
  sender_id: string;
  recipient_id: string;
}

export interface VentureMilestoneRow {
  id: string;
  venture_id: string;
  title: string;
  category: string;
  status: string;
  target_date: string | null;
  completed_at: string | null;
  evidence_url: string | null;
  evidence_note: string | null;
  visibility: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  category: string;
  title: string;
  body: string;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

/**
 * Dual-category FINDR discovery feed (RLS-enforced via caller-scoped Supabase client):
 * - Published Ventures from canonical `public.ventures` (active members only)
 * - Published Asset Listings from `public.findr_asset_listings` (enforces `visibility_tier`:
 *   `investor`-tier dossiers are visible strictly to verified investors, owners, and admins)
 * - Caller's Watchlist entries & Enquiries
 */
export const listFindrMarketplaceFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const db = asDynamicDb(supabase);

    const [venturesRes, assetsRes, watchlistRes, enquiriesRes] = await Promise.all([
      supabase
        .from("ventures")
        .select(
          "id, slug, name, logo_url, tagline, sector, country, city, stage, business_model, lifecycle_status, published_at, owner_id",
        )
        .eq("lifecycle_status", "published")
        .order("published_at", { ascending: false })
        .limit(100),
      db
        .from<FindrAssetListingRow[]>("findr_asset_listings")
        .select(
          "id, slug, title, asset_category, listing_intent, summary, location_country, location_city, valuation_basis, asking_amount_usd, cover_image_url, dossier_payload, lifecycle_status, verification_status, visibility_tier, aurion_asset_id, aurion_offering_id, published_at, owner_id",
        )
        .eq("lifecycle_status", "published")
        .order("published_at", { ascending: false })
        .limit(100),
      db
        .from<FindrWatchlistRow[]>("findr_watchlist")
        .select("id, listing_type, listing_id, created_at")
        .eq("user_id", userId),
      db
        .from<FindrEnquiryRow[]>("findr_enquiries")
        .select(
          "id, listing_type, listing_id, listing_title, enquiry_type, status, message, response_note, responded_at, created_at, sender_id, recipient_id",
        )
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(40),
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

/**
 * Lists the signed-in user's own FINDR asset listings across ALL lifecycle statuses
 * (draft, submitted, under_review, changes_requested, approved, published, archived).
 */
export const listMyFindrAssetsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = asDynamicDb(context.supabase);
    const { data, error } = await db
      .from<FindrAssetListingRow[]>("findr_asset_listings")
      .select(
        "id, slug, title, asset_category, listing_intent, summary, location_country, location_city, valuation_basis, asking_amount_usd, cover_image_url, dossier_payload, lifecycle_status, verification_status, visibility_tier, aurion_asset_id, aurion_offering_id, review_feedback, published_at, created_at, updated_at, owner_id",
      )
      .eq("owner_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingTableError(error)) {
        return { schemaReady: false, assets: [] as FindrAssetListingRow[] };
      }
      throw new Error(error.message ?? "Could not load your asset listings.");
    }

    return { schemaReady: true, assets: data ?? [] };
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
    const db = asDynamicDb(context.supabase);
    const { data: existing, error: findErr } = await db
      .from<{ id: string }>("findr_watchlist")
      .select("id")
      .eq("user_id", context.userId)
      .eq("listing_type", data.listingType)
      .eq("listing_id", data.listingId)
      .maybeSingle();

    if (findErr) {
      if (isMissingTableError(findErr)) {
        throw new Error("Watchlist migration 0010 is pending deployment.");
      }
      throw new Error(findErr.message ?? "Could not read watchlist.");
    }

    if (existing) {
      const { error: delErr } = await db.from("findr_watchlist").delete().eq("id", existing.id);
      if (delErr) throw new Error(delErr.message ?? "Could not remove from watchlist.");
      return { saved: false };
    }

    const { error: insErr } = await db.from("findr_watchlist").insert({
      user_id: context.userId,
      listing_type: data.listingType,
      listing_id: data.listingId,
    });
    if (insErr) throw new Error(insErr.message ?? "Could not save to watchlist.");
    return { saved: true };
  });

export const createFindrEnquiryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        listingType: z.enum(["venture", "asset"]),
        listingId: z.string().uuid(),
        recipientId: z.string().uuid().optional(),
        listingTitle: z.string().trim().min(1).max(160).optional(),
        enquiryType: z
          .enum(["investment", "partnership", "dossier_access", "capital_partner", "general"])
          .default("general"),
        message: z.string().trim().min(10).max(2000),
      })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const db = asDynamicDb(supabase);

    // Server-authoritative listing lookup (RLS ensures the caller is permitted to view it)
    let canonicalRecipientId: string | null = null;
    let canonicalTitle: string | null = null;

    if (data.listingType === "venture") {
      const { data: venture, error: vErr } = await supabase
        .from("ventures")
        .select("id, owner_id, name, lifecycle_status")
        .eq("id", data.listingId)
        .eq("lifecycle_status", "published")
        .maybeSingle();
      if (vErr) throw new Error(vErr.message);
      if (!venture) {
        throw new Error("Target venture is not published or not accessible.");
      }
      canonicalRecipientId = venture.owner_id;
      canonicalTitle = venture.name;
    } else {
      const { data: asset, error: aErr } = await db
        .from<{ id: string; owner_id: string; title: string; lifecycle_status: string }>(
          "findr_asset_listings",
        )
        .select("id, owner_id, title, lifecycle_status")
        .eq("id", data.listingId)
        .eq("lifecycle_status", "published")
        .maybeSingle();
      if (aErr) {
        if (isMissingTableError(aErr)) {
          throw new Error("Enquiries migration 0010 is pending deployment.");
        }
        throw new Error(aErr.message ?? "Could not verify target asset.");
      }
      if (!asset) {
        throw new Error("Target asset listing is not published or not accessible.");
      }
      canonicalRecipientId = asset.owner_id;
      canonicalTitle = asset.title;
    }

    if (canonicalRecipientId === userId) {
      throw new Error("You cannot send an enquiry to your own listing.");
    }

    const { data: row, error } = await db
      .from<{ id: string }>("findr_enquiries")
      .insert({
        sender_id: userId,
        recipient_id: canonicalRecipientId,
        listing_type: data.listingType,
        listing_id: data.listingId,
        listing_title: canonicalTitle.slice(0, 160),
        enquiry_type: data.enquiryType,
        message: data.message,
      })
      .select("id")
      .single();

    if (error || !row) {
      if (isMissingTableError(error)) {
        throw new Error("Enquiries migration 0010 is pending deployment.");
      }
      throw new Error(error?.message ?? "Could not record enquiry.");
    }
    return { id: row.id };
  });

/**
 * Allows an enquiry recipient to reply (`responded`) or either participant to `archived`.
 * Protected by RLS + `protect_findr_enquiry_fields()` trigger in migration 0010.
 */
export const respondFindrEnquiryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        enquiryId: z.string().uuid(),
        action: z.enum(["respond", "archive"]),
        responseNote: z.string().trim().max(2000).optional(),
      })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const db = asDynamicDb(context.supabase);

    const { data: existing, error: fetchErr } = await db
      .from<FindrEnquiryRow>("findr_enquiries")
      .select("id, sender_id, recipient_id, status")
      .eq("id", data.enquiryId)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message ?? "Could not load enquiry.");
    if (!existing) throw new Error("Enquiry not found or access denied.");

    const isRecipient = existing.recipient_id === context.userId;
    const isSender = existing.sender_id === context.userId;
    if (!isRecipient && !isSender) {
      throw new Error("You are not a participant in this enquiry.");
    }

    if (data.action === "respond") {
      if (!isRecipient) {
        throw new Error("Only the listing owner can reply to an enquiry.");
      }
      const note = data.responseNote?.trim() ?? "";
      if (note.length < 5) {
        throw new Error("Please write a reply of at least 5 characters.");
      }
      const { data: updated, error: updErr } = await db
        .from<{ id: string; status: string }>("findr_enquiries")
        .update({
          status: "responded",
          response_note: note,
          responded_at: new Date().toISOString(),
        })
        .eq("id", data.enquiryId)
        .select("id, status")
        .maybeSingle();
      if (updErr || !updated) {
        throw new Error(updErr?.message ?? "Could not save response.");
      }
      return { id: updated.id, status: updated.status };
    }

    const { data: archived, error: archErr } = await db
      .from<{ id: string; status: string }>("findr_enquiries")
      .update({ status: "archived" })
      .eq("id", data.enquiryId)
      .select("id, status")
      .maybeSingle();
    if (archErr || !archived) {
      throw new Error(archErr?.message ?? "Could not archive enquiry.");
    }
    return { id: archived.id, status: archived.status };
  });

export const createAssetListingDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => createAssetListingSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const db = asDynamicDb(context.supabase);
    const baseSlug = slugifyVentureName(data.title);
    const suffix = Math.random().toString(36).slice(2, 6);
    const slug = `${baseSlug.slice(0, 88)}-${suffix}`;

    const { data: inserted, error } = await db
      .from<{ id: string; slug: string }>("findr_asset_listings")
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

    if (error || !inserted) {
      if (isMissingTableError(error)) {
        throw new Error("Asset listings migration 0010 is pending deployment.");
      }
      throw new Error(error?.message ?? "Could not create asset dossier.");
    }

    return inserted;
  });

/**
 * Owner submits their draft or changes_requested asset dossier for DOT review.
 */
export const submitAssetListingForReviewFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ assetId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const db = asDynamicDb(context.supabase);

    const { data: existing, error: fetchErr } = await db
      .from<{ id: string; owner_id: string; lifecycle_status: string }>("findr_asset_listings")
      .select("id, owner_id, lifecycle_status")
      .eq("id", data.assetId)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message ?? "Could not load asset dossier.");
    if (!existing || existing.owner_id !== context.userId) {
      throw new Error("Asset dossier not found or access denied.");
    }
    if (!["draft", "changes_requested"].includes(existing.lifecycle_status)) {
      throw new Error("Only draft or changes-requested dossiers can be submitted for review.");
    }

    const { data: updated, error: updErr } = await db
      .from<{ id: string; lifecycle_status: string }>("findr_asset_listings")
      .update({
        lifecycle_status: "submitted",
        verification_status: "dossier_submitted",
      })
      .eq("id", data.assetId)
      .select("id, lifecycle_status")
      .maybeSingle();

    if (updErr || !updated) {
      throw new Error(updErr?.message ?? "Could not submit asset dossier.");
    }
    return updated;
  });

export const listAdminAssetListingsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("is_admin", { _user_id: userId });
    if (!isAdmin) throw new Error("Not authorized");

    const db = asDynamicDb(supabase);
    const { data, error } = await db
      .from<FindrAssetListingRow[]>("findr_asset_listings")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingTableError(error)) {
        return { schemaReady: false, assets: [] as FindrAssetListingRow[] };
      }
      throw new Error(error.message ?? "Could not load asset listings.");
    }
    return { schemaReady: true, assets: data ?? [] };
  });

export const reviewAssetListingFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        assetId: z.string().uuid(),
        toStatus: z.enum([
          "under_review",
          "approved",
          "published",
          "changes_requested",
          "rejected",
          "suspended",
        ]),
        visibilityTier: z.enum(["public", "investor", "private"]).optional(),
        feedback: z.string().trim().max(1000).optional().nullable(),
      })
      .parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("is_admin", { _user_id: userId });
    if (!isAdmin) throw new Error("Admins only");

    if (
      ["changes_requested", "rejected", "suspended"].includes(data.toStatus) &&
      (!data.feedback || data.feedback.trim().length < 5)
    ) {
      throw new Error("Provide a reviewer note (at least 5 characters) for this decision.");
    }

    const db = asDynamicDb(supabase);
    const updatePatch: Record<string, unknown> = {
      lifecycle_status: data.toStatus,
      review_feedback: data.feedback?.trim() || null,
    };
    if (data.toStatus === "approved" || data.toStatus === "published") {
      updatePatch.verification_status = "dot_reviewed";
    }
    if (data.toStatus === "published") {
      updatePatch.published_at = new Date().toISOString();
    }
    if (data.visibilityTier) {
      updatePatch.visibility_tier = data.visibilityTier;
    }

    const { data: updated, error } = await db
      .from<FindrAssetListingRow>("findr_asset_listings")
      .update(updatePatch)
      .eq("id", data.assetId)
      .select("id, lifecycle_status, verification_status, visibility_tier")
      .maybeSingle();

    if (error || !updated) {
      throw new Error(error?.message ?? "Could not update asset listing status.");
    }
    return updated;
  });

/**
 * Unified server read for Wallet overview:
 * combines AURION multi-asset capability status with DOT wallet flags.
 */
export const getUnifiedWalletContextFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: flagRows } = await supabase.from("platform_feature_flags").select("key, enabled");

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
 * Venture milestones CRUD for the Build Workspace (enforces editable lifecycle lock).
 */
export const listVentureMilestonesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ ventureId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const db = asDynamicDb(context.supabase);
    const { data: rows, error } = await db
      .from<VentureMilestoneRow[]>("venture_milestones")
      .select("*")
      .eq("venture_id", data.ventureId)
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingTableError(error)) {
        return { schemaReady: false, milestones: [] as VentureMilestoneRow[] };
      }
      throw new Error(error.message ?? "Could not load venture milestones.");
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
    const { supabase, userId } = context;

    // Enforce lifecycle lock consistently with venture updates
    const [{ data: venture }, { data: isAdmin }] = await Promise.all([
      supabase
        .from("ventures")
        .select("id, lifecycle_status")
        .eq("id", data.ventureId)
        .maybeSingle(),
      supabase.rpc("is_admin", { _user_id: userId }),
    ]);

    if (!venture) throw new Error("Venture not found or access denied.");
    if (!isAdmin && !isVentureEditableStatus(venture.lifecycle_status as VentureLifecycleStatus)) {
      throw new Error(
        `Milestones cannot be modified while venture is in "${venture.lifecycle_status}" status.`,
      );
    }

    const db = asDynamicDb(supabase);
    const mutableFields = {
      title: data.title,
      category: data.category,
      status: data.status,
      target_date: data.targetDate || null,
      completed_at: data.status === "completed" ? new Date().toISOString() : null,
      evidence_url: data.evidenceUrl || null,
      evidence_note: data.evidenceNote || null,
      visibility: data.visibility,
    };

    if (data.milestoneId) {
      const { data: updated, error } = await db
        .from<{ id: string }>("venture_milestones")
        .update(mutableFields)
        .eq("id", data.milestoneId)
        .eq("venture_id", data.ventureId)
        .select("id")
        .maybeSingle();
      if (error || !updated) {
        throw new Error(error?.message ?? "Milestone not found or permission denied.");
      }
      if (data.status === "completed") {
        await enqueuePingEvent({
          eventType: "venture.milestone_approved",
          entityId: updated.id,
          idempotencyKey: `milestone:${updated.id}:completed`,
          payload: {
            venture_id: data.ventureId,
            milestone_id: updated.id,
            title: data.title,
            category: data.category,
            visibility: data.visibility,
          },
        });
      }
      return { id: updated.id };
    }

    const { data: inserted, error } = await db
      .from<{ id: string }>("venture_milestones")
      .insert({
        venture_id: data.ventureId,
        created_by: userId,
        ...mutableFields,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      if (isMissingTableError(error)) {
        throw new Error("Venture milestones migration 0010 is pending deployment.");
      }
      throw new Error(error?.message ?? "Could not save milestone.");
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
    const { supabase, userId } = context;

    const [{ data: venture }, { data: isAdmin }] = await Promise.all([
      supabase
        .from("ventures")
        .select("id, lifecycle_status")
        .eq("id", data.ventureId)
        .maybeSingle(),
      supabase.rpc("is_admin", { _user_id: userId }),
    ]);

    if (!venture) throw new Error("Venture not found or access denied.");
    if (!isAdmin && !isVentureEditableStatus(venture.lifecycle_status as VentureLifecycleStatus)) {
      throw new Error(
        `Milestones cannot be deleted while venture is in "${venture.lifecycle_status}" status.`,
      );
    }

    const db = asDynamicDb(supabase);
    const { error } = await db
      .from("venture_milestones")
      .delete()
      .eq("id", data.milestoneId)
      .eq("venture_id", data.ventureId);
    if (error) throw new Error(error.message ?? "Could not delete milestone.");
    return { ok: true };
  });

export const listMyNotificationsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = asDynamicDb(context.supabase);
    const { data, error } = await db
      .from<NotificationRow[]>("notifications")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      if (isMissingTableError(error)) {
        return { schemaReady: false, notifications: [] as NotificationRow[] };
      }
      throw new Error(error.message ?? "Could not load notifications.");
    }
    return { schemaReady: true, notifications: data ?? [] };
  });

export const markNotificationReadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const db = asDynamicDb(context.supabase);
    const { error } = await db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message ?? "Could not update notification.");
    return { ok: true };
  });
