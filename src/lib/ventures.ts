import { z } from "zod";
import { VENTURE_STAGES, type VentureStage } from "./constants";
import type { StatusTone } from "@/components/dot/DotPrimitives";

export const VENTURE_LIFECYCLE_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "published",
  "changes_requested",
  "rejected",
  "suspended",
  "archived",
] as const;

export type VentureLifecycleStatus = (typeof VENTURE_LIFECYCLE_STATUSES)[number];

export const VENTURE_MEMBER_ROLES = [
  "owner",
  "co_founder",
  "team_editor",
  "viewer",
] as const;

export type VentureMemberRole = (typeof VENTURE_MEMBER_ROLES)[number];

export const VENTURE_VISIBILITY_TIERS = ["public", "investor", "private"] as const;
export type VentureVisibilityTier = (typeof VENTURE_VISIBILITY_TIERS)[number];

export const VENTURE_DOC_TYPES = [
  "pitch_deck",
  "financials",
  "traction_evidence",
  "incorporation",
  "other",
] as const;

export type VentureDocType = (typeof VENTURE_DOC_TYPES)[number];

export const VENTURE_DOC_TYPE_LABELS: Record<VentureDocType, string> = {
  pitch_deck: "Pitch Deck",
  financials: "Financials",
  traction_evidence: "Traction Evidence",
  incorporation: "Incorporation / Legal",
  other: "Supporting Document",
};

export const VENTURE_ROLE_LABELS: Record<VentureMemberRole, string> = {
  owner: "Founder (Owner)",
  co_founder: "Co-Founder",
  team_editor: "Team Editor",
  viewer: "Viewer",
};

export const VENTURE_STATUS_META: Record<
  VentureLifecycleStatus,
  { label: string; tone: StatusTone; summary: string }
> = {
  draft: {
    label: "Draft",
    tone: "neutral",
    summary: "Private workspace draft. Complete details and submit for review when ready.",
  },
  submitted: {
    label: "Submitted",
    tone: "gold",
    summary: "Queued for DOT review. Editing is locked while awaiting reviewer assignment.",
  },
  under_review: {
    label: "Under Review",
    tone: "gold",
    summary: "Currently being verified by DOT reviewers.",
  },
  changes_requested: {
    label: "Changes Requested",
    tone: "destructive",
    summary: "Reviewer requested updates. Address the feedback below and re-submit.",
  },
  approved: {
    label: "Approved",
    tone: "emerald",
    summary: "Approved by DOT review. Ready for you to publish to discovery.",
  },
  published: {
    label: "Published",
    tone: "emerald",
    summary: "Live for discovery according to your public and investor visibility settings.",
  },
  rejected: {
    label: "Rejected",
    tone: "destructive",
    summary: "Not approved for publication. Review feedback or return to draft to revise.",
  },
  suspended: {
    label: "Suspended",
    tone: "destructive",
    summary: "Temporarily hidden from public discovery pending administrative review.",
  },
  archived: {
    label: "Archived",
    tone: "neutral",
    summary: "Archived venture record. Hidden from discovery and read-only.",
  },
};

export const DEFAULT_VISIBILITY_CONFIG: VentureVisibilityConfig = {
  description: "public",
  traction: "investor",
  documents: "investor",
  team: "public",
  contact: "investor",
};

export function isSafeHttpsUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function slugifyVentureName(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base.length >= 2 ? base : "venture";
}

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => isSafeHttpsUrl(v), {
    message: "URL must begin with https://",
  });

export const ventureVisibilityConfigSchema = z.object({
  description: z.enum(VENTURE_VISIBILITY_TIERS).default("public"),
  traction: z.enum(VENTURE_VISIBILITY_TIERS).default("investor"),
  documents: z.enum(VENTURE_VISIBILITY_TIERS).default("investor"),
  team: z.enum(VENTURE_VISIBILITY_TIERS).default("public"),
  contact: z.enum(VENTURE_VISIBILITY_TIERS).default("investor"),
});

export type VentureVisibilityConfig = z.infer<typeof ventureVisibilityConfigSchema>;

export const venturePublicContactSchema = z.object({
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Enter a valid email address",
    }),
  website: optionalHttpsUrl,
  linkedin: optionalHttpsUrl,
});

export type VenturePublicContact = z.infer<typeof venturePublicContactSchema>;

export const createVentureDraftSchema = z.object({
  name: z.string().trim().min(2, "Venture name must be at least 2 characters").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  sector: z.string().trim().min(2).max(80).default("Other"),
  stage: z.enum(VENTURE_STAGES).default("Idea"),
  country: z.string().trim().max(80).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  tagline: z.string().trim().max(180).optional().nullable(),
  description: z.string().trim().max(4000).optional().nullable(),
  business_model: z.string().trim().max(1000).optional().nullable(),
  website_url: optionalHttpsUrl,
  logo_url: optionalHttpsUrl,
});

export type CreateVentureDraftInput = z.infer<typeof createVentureDraftSchema>;

export const updateVentureSchema = z.object({
  ventureId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  sector: z.string().trim().min(2).max(80),
  stage: z.enum(VENTURE_STAGES),
  country: z.string().trim().max(80).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  tagline: z.string().trim().max(180).optional().nullable(),
  description: z.string().trim().max(4000).optional().nullable(),
  business_model: z.string().trim().max(1000).optional().nullable(),
  website_url: optionalHttpsUrl,
  logo_url: optionalHttpsUrl,
  visibility_config: ventureVisibilityConfigSchema.optional(),
  public_contact: venturePublicContactSchema.optional(),
});

export const upsertVentureMemberSchema = z.object({
  ventureId: z.string().uuid(),
  dotId: z.string().trim().min(3, "Enter a valid DOT ID").max(60),
  role: z.enum(["co_founder", "team_editor", "viewer"]),
  title: z.string().trim().max(80).optional().nullable(),
  canEdit: z.boolean().default(false),
  canManageTeam: z.boolean().default(false),
  canSubmit: z.boolean().default(false),
});

export const removeVentureMemberSchema = z.object({
  ventureId: z.string().uuid(),
  targetUserId: z.string().uuid(),
});

export const upsertVentureMetricSchema = z.object({
  ventureId: z.string().uuid(),
  periodLabel: z.string().trim().min(2, "Period label is required (e.g. Q4 2026)").max(40),
  customersCount: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  monthlyRevenueUsd: z.number().min(0).max(1_000_000_000).nullable().optional(),
  operatingMetricLabel: z.string().trim().max(80).nullable().optional(),
  operatingMetricValue: z.string().trim().max(80).nullable().optional(),
  tractionSummary: z.string().trim().max(1000).nullable().optional(),
  evidenceUrl: optionalHttpsUrl,
  evidenceNote: z.string().trim().max(500).nullable().optional(),
  visibility: z.enum(VENTURE_VISIBILITY_TIERS).default("investor"),
});

export const addVentureDocumentSchema = z
  .object({
    ventureId: z.string().uuid(),
    docType: z.enum(VENTURE_DOC_TYPES),
    title: z.string().trim().min(2, "Document title is required").max(160),
    externalUrl: optionalHttpsUrl,
    storagePath: z.string().trim().max(500).nullable().optional(),
    mimeType: z.string().trim().max(120).nullable().optional(),
    sizeBytes: z.number().int().positive().max(26_214_400).nullable().optional(),
    visibility: z.enum(VENTURE_VISIBILITY_TIERS).default("investor"),
  })
  .refine((d) => Boolean(d.externalUrl || d.storagePath), {
    message: "Provide a document link (HTTPS) or uploaded file path",
  });

export const transitionVentureLifecycleSchema = z.object({
  ventureId: z.string().uuid(),
  toStatus: z.enum(VENTURE_LIFECYCLE_STATUSES),
  feedback: z.string().trim().max(2000).optional().nullable(),
});

// ============================================================================
// Pure Permission & Lifecycle Evaluators (mirroring DB 0009 RPC/RLS 1-to-1)
// ============================================================================

export interface VentureMemberRecord {
  user_id: string;
  role: VentureMemberRole;
  status: "invited" | "active" | "revoked";
  can_edit: boolean;
  can_manage_team: boolean;
  can_submit: boolean;
  title?: string | null;
}

export interface VenturePermissionSet {
  isOwner: boolean;
  isMember: boolean;
  canEdit: boolean;
  canManageTeam: boolean;
  canSubmit: boolean;
  canArchive: boolean;
  canReview: boolean;
}

export function evaluateVenturePermissions(params: {
  ventureOwnerId: string;
  members: VentureMemberRecord[];
  actorId: string;
  isActorActive: boolean;
  isActorAdmin: boolean;
}): VenturePermissionSet {
  const { ventureOwnerId, members, actorId, isActorActive, isActorAdmin } = params;
  const isOwner = ventureOwnerId === actorId;
  const activeMember = members.find((m) => m.user_id === actorId && m.status === "active");
  const isMember = isOwner || Boolean(activeMember);

  if (!isActorActive) {
    return {
      isOwner,
      isMember,
      canEdit: false,
      canManageTeam: false,
      canSubmit: false,
      canArchive: false,
      canReview: false,
    };
  }

  return {
    isOwner,
    isMember,
    canEdit: isOwner || Boolean(activeMember?.can_edit),
    canManageTeam:
      isOwner ||
      Boolean(activeMember?.role === "co_founder" && activeMember?.can_manage_team),
    canSubmit: isOwner || Boolean(activeMember?.can_submit),
    canArchive: isOwner || isActorAdmin,
    canReview: isActorAdmin,
  };
}

export function isVentureEditableStatus(status: VentureLifecycleStatus): boolean {
  return (
    status === "draft" ||
    status === "changes_requested" ||
    status === "approved" ||
    status === "published"
  );
}

export function validateLifecycleTransition(params: {
  currentStatus: VentureLifecycleStatus;
  targetStatus: VentureLifecycleStatus;
  description: string | null | undefined;
  feedback?: string | null;
  permissions: VenturePermissionSet;
}): { ok: true } | { ok: false; reason: string } {
  const { currentStatus, targetStatus, description, feedback, permissions } = params;
  const cleanFeedback = feedback?.trim() ?? "";

  if (currentStatus === targetStatus) {
    return { ok: false, reason: `Venture is already ${targetStatus}.` };
  }

  switch (targetStatus) {
    case "submitted":
      if (!permissions.canSubmit) {
        return { ok: false, reason: "Only authorized founders can submit a venture for review." };
      }
      if (currentStatus !== "draft" && currentStatus !== "changes_requested") {
        return { ok: false, reason: `Cannot submit from status ${currentStatus}.` };
      }
      if ((description?.trim().length ?? 0) < 20) {
        return {
          ok: false,
          reason: "Add a venture description of at least 20 characters before submitting.",
        };
      }
      return { ok: true };

    case "under_review":
      if (!permissions.canReview) {
        return { ok: false, reason: "Only admins can move a venture under review." };
      }
      if (currentStatus !== "submitted" && currentStatus !== "suspended") {
        return { ok: false, reason: `Cannot begin review from status ${currentStatus}.` };
      }
      return { ok: true };

    case "approved":
    case "changes_requested":
    case "rejected":
      if (!permissions.canReview) {
        return { ok: false, reason: "Only admins can review ventures." };
      }
      if (currentStatus !== "submitted" && currentStatus !== "under_review") {
        return { ok: false, reason: "Venture must be submitted or under review first." };
      }
      if (
        (targetStatus === "changes_requested" || targetStatus === "rejected") &&
        cleanFeedback.length === 0
      ) {
        return {
          ok: false,
          reason: "Review feedback is required when requesting changes or rejecting.",
        };
      }
      return { ok: true };

    case "published":
      if (!permissions.canSubmit && !permissions.canReview) {
        return { ok: false, reason: "Only authorized founders or admins can publish." };
      }
      if (currentStatus !== "approved") {
        return { ok: false, reason: "Only approved ventures can be published." };
      }
      return { ok: true };

    case "suspended":
      if (!permissions.canReview) {
        return { ok: false, reason: "Only admins can suspend a venture." };
      }
      if (currentStatus !== "approved" && currentStatus !== "published") {
        return { ok: false, reason: "Only approved or published ventures can be suspended." };
      }
      if (cleanFeedback.length === 0) {
        return { ok: false, reason: "A reason is required to suspend a venture." };
      }
      return { ok: true };

    case "archived":
      if (!permissions.canArchive) {
        return { ok: false, reason: "Only the venture owner or an admin can archive." };
      }
      return { ok: true };

    case "draft":
      if (!permissions.isOwner) {
        return { ok: false, reason: "Only the venture owner can return a venture to draft." };
      }
      if (currentStatus !== "changes_requested" && currentStatus !== "rejected") {
        return { ok: false, reason: `Cannot return to draft from status ${currentStatus}.` };
      }
      return { ok: true };

    default:
      return { ok: false, reason: "Unsupported lifecycle status." };
  }
}

export type VentureAudience = "public" | "verified_investor" | "team_or_admin";

export function canAudienceSeeTier(
  tier: VentureVisibilityTier,
  audience: VentureAudience,
): boolean {
  if (audience === "team_or_admin") return true;
  if (tier === "public") return true;
  if (tier === "investor" && audience === "verified_investor") return true;
  return false;
}

export function parseVisibilityConfig(raw: unknown): VentureVisibilityConfig {
  const parsed = ventureVisibilityConfigSchema.safeParse(raw);
  return parsed.success ? parsed.data : { ...DEFAULT_VISIBILITY_CONFIG };
}

export function parsePublicContact(raw: unknown): VenturePublicContact {
  const parsed = venturePublicContactSchema.safeParse(raw);
  return parsed.success ? parsed.data : { email: null, website: null, linkedin: null };
}

export interface VentureRecord {
  id: string;
  slug: string;
  owner_id: string;
  name: string;
  logo_url: string | null;
  tagline: string | null;
  description: string | null;
  sector: string;
  country: string | null;
  city: string | null;
  stage: VentureStage | string;
  business_model: string | null;
  website_url: string | null;
  lifecycle_status: VentureLifecycleStatus;
  visibility_config: VentureVisibilityConfig | Record<string, string | null> | null;
  public_contact: VenturePublicContact | Record<string, string | null> | null;
  review_feedback: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VentureMetricRecord {
  id: string;
  venture_id: string;
  period_label: string;
  customers_count: number | null;
  monthly_revenue_usd: number | null;
  operating_metric_label: string | null;
  operating_metric_value: string | null;
  traction_summary: string | null;
  evidence_url: string | null;
  evidence_note: string | null;
  visibility: VentureVisibilityTier;
  created_by: string;
  created_at: string;
}

export interface VentureDocumentRecord {
  id: string;
  venture_id: string;
  doc_type: VentureDocType;
  title: string;
  storage_path: string | null;
  external_url: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  visibility: VentureVisibilityTier;
  uploaded_by: string;
  created_at: string;
}

/**
 * Redacts private / investor-only fields based on caller audience.
 * Guarantees private metrics, pitch decks, contact details, and review notes never leak publicly.
 */
export function filterVentureForAudience<
  TMember extends { status?: string; role?: string },
>(params: {
  venture: VentureRecord;
  metrics: VentureMetricRecord[];
  documents: VentureDocumentRecord[];
  members: TMember[];
  audience: VentureAudience;
}) {
  const { venture, metrics, documents, members, audience } = params;
  const vis = parseVisibilityConfig(venture.visibility_config);
  const contact = parsePublicContact(venture.public_contact);

  const visibleDescription = canAudienceSeeTier(vis.description, audience)
    ? venture.description
    : null;
  const visibleContact = canAudienceSeeTier(vis.contact, audience)
    ? contact
    : { email: null, website: null, linkedin: null };
  const visibleMetrics = canAudienceSeeTier(vis.traction, audience)
    ? metrics.filter((m) => canAudienceSeeTier(m.visibility, audience))
    : [];
  const visibleDocuments = canAudienceSeeTier(vis.documents, audience)
    ? documents.filter((d) => canAudienceSeeTier(d.visibility, audience))
    : [];
  const visibleMembers = canAudienceSeeTier(vis.team, audience)
    ? members.filter((m) => audience === "team_or_admin" || m.status === "active")
    : [];

  return {
    venture: {
      ...venture,
      description: visibleDescription,
      public_contact: visibleContact,
      // Never leak internal editorial review notes to non-team external viewers
      review_feedback: audience === "team_or_admin" ? venture.review_feedback : null,
      reviewed_by: audience === "team_or_admin" ? venture.reviewed_by : null,
    },
    visibility: vis,
    contact: visibleContact,
    metrics: visibleMetrics,
    documents: visibleDocuments,
    members: visibleMembers,
  };
}
