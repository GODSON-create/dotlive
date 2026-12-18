import { z } from "zod";

/**
 * FINDR Multi-Asset Discovery & Category-Specific Dossier Domain Definitions (Parts 6 & 7).
 *
 * Strictly distinguishes:
 * - Venture Listings (drawn from canonical DOT ventures)
 * - Individual Asset Listings (Real Estate, IP, Equipment, Infrastructure, Licences, Tokenized Assets)
 * - Discovery vs. DOT Review vs. AURION Verified Dossier vs. Formal Offering
 */

export const FINDR_ASSET_CATEGORIES = [
  "real_estate",
  "intellectual_property",
  "equipment",
  "infrastructure",
  "licence",
  "tokenized_asset",
  "other",
] as const;

export type FindrAssetCategory = (typeof FINDR_ASSET_CATEGORIES)[number];

export const FINDR_ASSET_CATEGORY_META: Record<
  FindrAssetCategory,
  { label: string; shortLabel: string; description: string }
> = {
  real_estate: {
    label: "Land & Real Estate",
    shortLabel: "Real Estate",
    description: "Titled land, commercial real estate, industrial plots, and development parcels.",
  },
  intellectual_property: {
    label: "Intellectual Property",
    shortLabel: "IP",
    description: "Patents, trademarks, copyrights, proprietary software, and commercial licensable rights.",
  },
  equipment: {
    label: "Equipment & Machinery",
    shortLabel: "Equipment",
    description: "Industrial machinery, energy hardware, agricultural or logistics fleet assets.",
  },
  infrastructure: {
    label: "Infrastructure",
    shortLabel: "Infrastructure",
    description: "Energy microgrids, logistics hubs, cold-chain facilities, and telecom towers.",
  },
  licence: {
    label: "Licences & Rights",
    shortLabel: "Licences",
    description: "Regulatory permits, mineral/telecom concessions, and transferable operating rights.",
  },
  tokenized_asset: {
    label: "Tokenized Assets",
    shortLabel: "Tokenized",
    description: "AURION-registered fractional or on-chain real-world asset representations.",
  },
  other: {
    label: "Other Eligible Assets",
    shortLabel: "Other Assets",
    description: "Structured institutional assets with verifiable title and valuation documentation.",
  },
};

export const FINDR_LISTING_INTENTS = [
  "investment",
  "sale",
  "partnership",
  "licensing",
  "discovery",
] as const;

export type FindrListingIntent = (typeof FINDR_LISTING_INTENTS)[number];

export const FINDR_LISTING_INTENT_LABELS: Record<FindrListingIntent, string> = {
  investment: "Seeking Investment",
  sale: "Direct Acquisition",
  partnership: "Strategic Partnership",
  licensing: "Licensing Opportunity",
  discovery: "Discovery & Visibility",
};

export const VERIFICATION_STATUS_META: Record<
  "unverified" | "dossier_submitted" | "dot_reviewed" | "aurion_verified",
  { label: string; tone: "neutral" | "gold" | "emerald" }
> = {
  unverified: { label: "Unverified Draft", tone: "neutral" },
  dossier_submitted: { label: "Dossier Submitted", tone: "gold" },
  dot_reviewed: { label: "DOT Profile Reviewed", tone: "emerald" },
  aurion_verified: { label: "AURION Verified Asset", tone: "emerald" },
};

/** Category-specific structured dossier field definitions (Part 7 — never one generic form) */
export interface DossierFieldSpec {
  key: string;
  label: string;
  placeholder: string;
  required?: boolean;
}

export const CATEGORY_DOSSIER_FIELDS: Record<FindrAssetCategory, DossierFieldSpec[]> = {
  real_estate: [
    { key: "property_type", label: "Property Type", placeholder: "e.g. Commercial Land, Mixed-Use Building", required: true },
    { key: "land_area", label: "Land / Floor Area", placeholder: "e.g. 2,400 sqm" },
    { key: "title_type", label: "Title Documentation", placeholder: "e.g. Certificate of Occupancy (C of O), Governor's Consent", required: true },
    { key: "survey_plan_ref", label: "Survey Plan Reference", placeholder: "Survey number & issuing registry" },
    { key: "encumbrance_status", label: "Legal / Encumbrance Status", placeholder: "Freehold, clear of liens" },
    { key: "valuation_authority", label: "Independent Valuation Firm", placeholder: "Appraiser & valuation date" },
  ],
  intellectual_property: [
    { key: "ip_type", label: "IP Classification", placeholder: "Patent, Trademark, Copyright, Trade Secret", required: true },
    { key: "registration_number", label: "Registration / Filing ID", placeholder: "Registry reference number", required: true },
    { key: "jurisdiction", label: "Protected Jurisdictions", placeholder: "e.g. Nigeria, ARIPO, WIPO" },
    { key: "ownership_entity", label: "Registered Owner Entity", placeholder: "Legal entity or inventor name" },
    { key: "licensing_rights", label: "Licensing / Usage Rights", placeholder: "Exclusive, non-exclusive, territory scope" },
    { key: "commercial_status", label: "Commercial Deployment", placeholder: "Active revenue, licensed, or ready to commercialize" },
  ],
  equipment: [
    { key: "equipment_class", label: "Equipment Category", placeholder: "e.g. Solar Inverters, Processing Plant", required: true },
    { key: "manufacturer_model", label: "Manufacturer & Model", placeholder: "OEM, model & serial prefix" },
    { key: "condition_year", label: "Condition & Year", placeholder: "e.g. Operational · 2024" },
    { key: "custody_location", label: "Physical Location / Custody", placeholder: "Facility & city" },
    { key: "maintenance_record", label: "Inspection / Maintenance Log", placeholder: "Last certified inspection date" },
  ],
  infrastructure: [
    { key: "infrastructure_type", label: "Infrastructure Type", placeholder: "e.g. Cold-Chain Hub, Solar Microgrid", required: true },
    { key: "capacity_spec", label: "Operating Capacity", placeholder: "e.g. 500 kW / 1,200 MT storage" },
    { key: "concession_terms", label: "Concession / Operating Term", placeholder: "Tenure & counterparty" },
    { key: "revenue_contract", label: "Offtake / Utilization Status", placeholder: "Contracted vs merchant revenue" },
  ],
  licence: [
    { key: "licence_type", label: "Licence / Permit Type", placeholder: "e.g. Payment Service Licence, Mining Lease", required: true },
    { key: "issuing_authority", label: "Issuing Regulator", placeholder: "Authority & jurisdiction", required: true },
    { key: "transferability", label: "Transferability Rules", placeholder: "Subject to regulator approval / assignable" },
    { key: "expiry_date", label: "Validity / Renewal Date", placeholder: "YYYY-MM-DD" },
  ],
  tokenized_asset: [
    { key: "underlying_asset", label: "Underlying Real-World Asset", placeholder: "Legal backing & SPV structure", required: true },
    { key: "token_standard", label: "Token Standard / Network", placeholder: "AURION Registry / ERC-3643 (verified via AURION)" },
    { key: "custodian_entity", label: "Qualified Custodian / Trustee", placeholder: "Legal title holder" },
    { key: "audit_reference", label: "Reserve / Attestation Reference", placeholder: "AURION verification ref" },
  ],
  other: [
    { key: "asset_summary", label: "Asset Specification", placeholder: "Core physical or legal attributes", required: true },
    { key: "ownership_proof", label: "Ownership Documentation", placeholder: "Deed, invoice, or registry certificate" },
    { key: "valuation_notes", label: "Valuation Basis", placeholder: "Appraisal or transaction comparable" },
  ],
};

export const createAssetListingSchema = z.object({
  title: z.string().trim().min(2).max(160),
  assetCategory: z.enum(FINDR_ASSET_CATEGORIES),
  listingIntent: z.enum(FINDR_LISTING_INTENTS).default("investment"),
  summary: z.string().trim().min(10).max(2000),
  locationCountry: z.string().trim().max(80).optional().nullable(),
  locationCity: z.string().trim().max(80).optional().nullable(),
  valuationBasis: z.string().trim().max(240).optional().nullable(),
  askingAmountUsd: z.number().nonnegative().max(1_000_000_000).optional().nullable(),
  dossierPayload: z.record(z.string().max(64), z.string().max(500)).default({}),
});

export interface VentureDossierReadinessItem {
  id: string;
  label: string;
  section: "overview" | "team" | "milestones" | "traction" | "documents" | "visibility" | "ava";
  complete: boolean;
  hint: string;
}

/**
 * Pure helper computing a founder's live Venture Dossier readiness checklist (Part 4).
 * Zero fabricated scores — calculated strictly from persisted venture & AVA fields.
 */
export function evaluateVentureDossierReadiness(input: {
  venture: {
    name?: string | null;
    tagline?: string | null;
    description?: string | null;
    sector?: string | null;
    country?: string | null;
    business_model?: string | null;
  };
  membersCount: number;
  metricsCount: number;
  documentsCount: number;
  milestonesCount: number;
  hasAvaAssessment: boolean;
}): {
  items: VentureDossierReadinessItem[];
  completedCount: number;
  totalCount: number;
  percent: number;
  nextAction: VentureDossierReadinessItem | null;
} {
  const v = input.venture;
  const items: VentureDossierReadinessItem[] = [
    {
      id: "identity",
      label: "Company identity & positioning",
      section: "overview",
      complete: Boolean(v.name?.trim() && v.tagline?.trim() && v.sector && v.country),
      hint: "Add your venture tagline, primary sector, and operating country.",
    },
    {
      id: "narrative",
      label: "Business model & venture narrative",
      section: "overview",
      complete: Boolean(v.business_model?.trim() && (v.description?.trim().length ?? 0) >= 60),
      hint: "Explain how the business creates and captures value (at least 60 characters).",
    },
    {
      id: "team",
      label: "Founders & team permissions",
      section: "team",
      complete: input.membersCount >= 1,
      hint: "Confirm founder roles or invite co-founders by DOT ID.",
    },
    {
      id: "milestones",
      label: "Business milestones recorded",
      section: "milestones",
      complete: input.milestonesCount >= 1,
      hint: "Log key product, legal, or commercial execution milestones.",
    },
    {
      id: "traction",
      label: "Traction & revenue evidence",
      section: "traction",
      complete: input.metricsCount >= 1,
      hint: "Record at least one reporting period with verifiable metrics or evidence.",
    },
    {
      id: "documents",
      label: "Pitch deck & supporting dossier documents",
      section: "documents",
      complete: input.documentsCount >= 1,
      hint: "Upload or link your pitch deck, financial model, or incorporation evidence.",
    },
    {
      id: "ava",
      label: "AVA readiness assessment",
      section: "ava",
      complete: input.hasAvaAssessment,
      hint: "Complete your baseline AVA assessment to establish operational readiness.",
    },
  ];

  const completedCount = items.filter((i) => i.complete).length;
  const totalCount = items.length;
  const percent = Math.round((completedCount / totalCount) * 100);
  const nextAction = items.find((i) => !i.complete) ?? null;

  return { items, completedCount, totalCount, percent, nextAction };
}
