import { z } from "zod";

/**
 * DOT BUILD 2027 — Configurable $100,000 Builder Development Package Model.
 *
 * Strategic invariants:
 * - Target stated package value is $100,000 per admitted individual builder.
 * - Across 10,000 individual builders, aggregate stated package value is $1,000,000,000 ($1B).
 * - This is NOT a participation fee — it is the stated value of development resources and
 *   opportunities included in the programme by Avantage Group.
 * - Do NOT fabricate market prices for components whose internal valuation is not yet approved;
 *   mark unapproved components explicitly as `pending_internal_valuation`.
 * - Exclude the $200 / ₦300,000 per-venture application fee from the $100,000 package.
 */

export const DOT_BUILD_TARGET_BUILDERS = 10_000 as const;
export const DOT_BUILD_DURATION_DAYS = 90 as const;
export const DOT_BUILD_PACKAGE_TARGET_USD = 100_000 as const;
export const DOT_BUILD_AGGREGATE_VALUE_USD =
  DOT_BUILD_TARGET_BUILDERS * DOT_BUILD_PACKAGE_TARGET_USD; // $1,000,000,000

export const DOT_BUILD_VENTURE_APPLICATION_FEE_USD = 200 as const;
export const DOT_BUILD_VENTURE_APPLICATION_FEE_NGN = 300_000 as const;

export const PACKAGE_COMPONENT_KEYS = [
  "dot_build_education",
  "griot_ai_premium",
  "google_ai_pro",
  "industry_expertise",
  "avantage_builder_support",
  "visibility_and_distribution",
  "hub_and_physical_infrastructure",
] as const;

export type PackageComponentKey = (typeof PACKAGE_COMPONENT_KEYS)[number];

export const BENEFIT_TYPES = ["guaranteed", "conditional", "opportunity_based"] as const;
export type BenefitType = (typeof BENEFIT_TYPES)[number];

export const VALUATION_STATUSES = ["approved", "pending_internal_valuation"] as const;
export type ValuationStatus = (typeof VALUATION_STATUSES)[number];

export interface DotBuildPackageComponent {
  key: PackageComponentKey;
  code: "A" | "B" | "C" | "D" | "E" | "F" | "G";
  title: string;
  subtitle: string;
  durationLabel: string;
  /** Approved stated USD value, or null when pending internal valuation. Never fabricated. */
  statedValueUsd: number | null;
  valuationStatus: ValuationStatus;
  benefitType: BenefitType;
  deliverables: string[];
  qualificationNote: string;
  sortOrder: number;
  updatedAt?: string | null;
}

export const BENEFIT_TYPE_META: Record<
  BenefitType,
  { label: string; shortLabel: string; description: string }
> = {
  guaranteed: {
    label: "Guaranteed (Admitted Builders)",
    shortLabel: "Guaranteed",
    description: "Core entitlement provisioned for every admitted builder upon cohort activation.",
  },
  conditional: {
    label: "Conditional (Subject to Availability)",
    shortLabel: "Conditional",
    description:
      "Allocated only where confirmed capacity, regional hub availability, or eligibility criteria are met.",
  },
  opportunity_based: {
    label: "Opportunity-Based",
    shortLabel: "Opportunity-Based",
    description:
      "Structured access and earned opportunities matched to industry track, progress, and milestone quality.",
  },
};

/**
 * Default configurable valuation baseline.
 * Administrators can update individual component values, valuation statuses, and descriptions
 * via `public.dot_build_package_config` without modifying frontend code.
 */
export const DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS: readonly DotBuildPackageComponent[] = [
  {
    key: "dot_build_education",
    code: "A",
    title: "DOT BUILD Education",
    subtitle: "Complete practical venture creation & AI industry-automation curriculum",
    durationLabel: "90-day cohort + programme learning access",
    statedValueUsd: 10_000,
    valuationStatus: "approved",
    benefitType: "guaranteed",
    deliverables: [
      "Complete DOT BUILD educational curriculum & execution playbooks",
      "Industry-specific operational problem identification & process mapping",
      "Business model architecture, unit economics & commercialisation training",
      "Applied AI integration, workflow automation & product engineering tracks",
      "Deployment, pilot execution & venture dossier preparation materials",
    ],
    qualificationNote:
      "Included for all admitted DOT BUILD 2027 builders at an intended stated curriculum value of $10,000.",
    sortOrder: 1,
  },
  {
    key: "griot_ai_premium",
    code: "B",
    title: "GRIOT AI Premium",
    subtitle: "AI-assisted research, venture planning, product build & operational intelligence",
    durationLabel: "3 months",
    statedValueUsd: null,
    valuationStatus: "pending_internal_valuation",
    benefitType: "guaranteed",
    deliverables: [
      "Three months of premium GRIOT AI access across the 90-day build cycle",
      "AI-assisted industry research, workflow decomposition & market analysis",
      "Structured business planning, hypothesis validation & milestone reviews",
      "Product development assistance, technical architecture & operational support",
      "Access to eligible GRIOT capabilities integrated with DOT venture records",
    ],
    qualificationNote:
      "Provisioned to admitted builders upon cohort activation. Individual stated USD valuation is pending internal Avantage approval.",
    sortOrder: 2,
  },
  {
    key: "google_ai_pro",
    code: "C",
    title: "Google AI Pro",
    subtitle: "Individual Google AI Pro subscription for eligible premium Google AI tools",
    durationLabel: "3 months",
    statedValueUsd: null,
    valuationStatus: "pending_internal_valuation",
    benefitType: "guaranteed",
    deliverables: [
      "Three months of individual Google AI Pro subscription access",
      "Access to Google's eligible premium AI services included under the individual plan",
      "Supports personal research, drafting, coding, analysis & productivity workflows",
    ],
    qualificationNote:
      "Individual Google AI Pro subscription only — distinct from Gemini API usage credits and distinct from GRIOT AI infrastructure. Stated valuation pending internal approval.",
    sortOrder: 3,
  },
  {
    key: "industry_expertise",
    code: "D",
    title: "Industry Expertise",
    subtitle: "Specialist domain operators & sector practitioners matched to your industry",
    durationLabel: "90-day cohort cycle",
    statedValueUsd: null,
    valuationStatus: "pending_internal_valuation",
    benefitType: "opportunity_based",
    deliverables: [
      "Access to relevant industry experts aligned with your chosen target sector",
      "Practical review of real operational bottlenecks & proposed automation workflows",
      "Expert-led industry sessions, clinics & technical/commercial feedback loops",
      "Guidance on industry compliance, procurement cycles & deployment feasibility",
    ],
    qualificationNote:
      "Matched by target industry and milestone readiness. Exact stated valuation pending internal approval.",
    sortOrder: 4,
  },
  {
    key: "avantage_builder_support",
    code: "E",
    title: "Avantage Builder Support",
    subtitle: "Structured execution support with the Avantage team & ecosystem",
    durationLabel: "90-day cohort cycle",
    statedValueUsd: null,
    valuationStatus: "pending_internal_valuation",
    benefitType: "opportunity_based",
    deliverables: [
      "Structured opportunities to work alongside the Avantage venture & product team",
      "Venture development guidance across validation, GTM & operational design",
      "Business, operational & product execution support on key sprint blockers",
      "Access to relevant Avantage ecosystem tooling & partner pathways",
    ],
    qualificationNote:
      "Structured support based on active sprint participation and review checkpoints. Stated valuation pending internal approval.",
    sortOrder: 5,
  },
  {
    key: "visibility_and_distribution",
    code: "F",
    title: "Visibility & Distribution",
    subtitle: "DOT, Ping & partner network exposure for eligible ventures and builders",
    durationLabel: "90-day cohort + DOT DEMO showcase",
    statedValueUsd: null,
    valuationStatus: "pending_internal_valuation",
    benefitType: "opportunity_based",
    deliverables: [
      "Eligible venture visibility across DOT discovery and Ping distribution channels",
      "Curated founder and venture spotlights for high-execution teams",
      "Introductions and exposure to relevant industry networks & potential partners",
      "Opportunities to present completed solutions & pilot evidence to evaluators",
    ],
    qualificationNote:
      "Eligibility depends on milestone completion, verification checks & solution quality. Stated valuation pending internal approval.",
    sortOrder: 6,
  },
  {
    key: "hub_and_physical_infrastructure",
    code: "G",
    title: "Hub & Physical Infrastructure",
    subtitle: "Potential access to physical development hubs, connectivity & shared equipment",
    durationLabel: "Subject to regional allocation",
    statedValueUsd: null,
    valuationStatus: "pending_internal_valuation",
    benefitType: "conditional",
    deliverables: [
      "Potential access to designated physical development hubs where available",
      "High-reliability internet connectivity & shared workspace infrastructure",
      "Conditional access to shared equipment allocated for eligible build needs",
    ],
    qualificationNote:
      "Strictly conditional on confirmed hub availability, geographic proximity & allocation capacity — NOT guaranteed for every participant. Stated valuation pending internal approval.",
    sortOrder: 7,
  },
];

export const updatePackageComponentSchema = z
  .object({
    key: z.enum(PACKAGE_COMPONENT_KEYS),
    title: z.string().trim().min(2).max(120),
    subtitle: z.string().trim().min(4).max(240),
    durationLabel: z.string().trim().min(2).max(100),
    statedValueUsd: z.number().int().nonnegative().max(100_000).nullable(),
    valuationStatus: z.enum(VALUATION_STATUSES),
    benefitType: z.enum(BENEFIT_TYPES),
    deliverables: z.array(z.string().trim().min(3).max(240)).min(1).max(10),
    qualificationNote: z.string().trim().min(5).max(500),
    reason: z.string().trim().min(3, "Provide an audit reason for this valuation update").max(500),
  })
  .superRefine((val, ctx) => {
    if (
      val.valuationStatus === "approved" &&
      (val.statedValueUsd === null || val.statedValueUsd <= 0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["statedValueUsd"],
        message: "Approved valuations must specify a positive USD amount.",
      });
    }
    if (val.valuationStatus === "pending_internal_valuation" && val.statedValueUsd !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["statedValueUsd"],
        message: "Clear the USD figure when marking a component as pending internal valuation.",
      });
    }
  });

export type UpdatePackageComponentInput = z.infer<typeof updatePackageComponentSchema>;

export interface PackageValuationSummary {
  targetPackageUsd: number;
  builderCapacity: number;
  aggregateTargetUsd: number;
  approvedTotalUsd: number;
  pendingComponentCount: number;
  approvedComponentCount: number;
  unallocatedTargetUsd: number;
  countsByBenefitType: Record<BenefitType, number>;
  isFullyApproved: boolean;
}

export function computePackageValuationSummary(
  components: readonly DotBuildPackageComponent[],
  targetPackageUsd: number = DOT_BUILD_PACKAGE_TARGET_USD,
  builderCapacity: number = DOT_BUILD_TARGET_BUILDERS,
): PackageValuationSummary {
  let approvedTotalUsd = 0;
  let pendingComponentCount = 0;
  let approvedComponentCount = 0;
  const countsByBenefitType: Record<BenefitType, number> = {
    guaranteed: 0,
    conditional: 0,
    opportunity_based: 0,
  };

  for (const item of components) {
    countsByBenefitType[item.benefitType] += 1;
    if (item.valuationStatus === "approved" && typeof item.statedValueUsd === "number") {
      approvedTotalUsd += item.statedValueUsd;
      approvedComponentCount += 1;
    } else {
      pendingComponentCount += 1;
    }
  }

  return {
    targetPackageUsd,
    builderCapacity,
    aggregateTargetUsd: targetPackageUsd * builderCapacity,
    approvedTotalUsd,
    pendingComponentCount,
    approvedComponentCount,
    unallocatedTargetUsd: Math.max(0, targetPackageUsd - approvedTotalUsd),
    countsByBenefitType,
    isFullyApproved: pendingComponentCount === 0,
  };
}

export function formatPackageUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Merges database-stored overrides from `dot_build_package_config` onto the canonical default
 * component catalog while maintaining deterministic A–G sort order.
 */
export function mergePackageConfigRows(
  rows: Array<{
    component_key: string;
    title?: string | null;
    subtitle?: string | null;
    duration_label?: string | null;
    stated_value_usd?: number | null;
    valuation_status?: string | null;
    benefit_type?: string | null;
    deliverables?: unknown;
    qualification_note?: string | null;
    sort_order?: number | null;
    updated_at?: string | null;
  }> = [],
): DotBuildPackageComponent[] {
  const byKey = new Map(rows.map((r) => [r.component_key, r]));

  return DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS.map((base) => {
    const override = byKey.get(base.key);
    if (!override) return { ...base, deliverables: [...base.deliverables] };

    const validValuationStatus: ValuationStatus =
      override.valuation_status === "approved" ||
      override.valuation_status === "pending_internal_valuation"
        ? override.valuation_status
        : base.valuationStatus;

    const validBenefitType: BenefitType =
      override.benefit_type === "guaranteed" ||
      override.benefit_type === "conditional" ||
      override.benefit_type === "opportunity_based"
        ? override.benefit_type
        : base.benefitType;

    const parsedDeliverables =
      Array.isArray(override.deliverables) &&
      override.deliverables.every((d) => typeof d === "string" && d.trim().length > 0) &&
      override.deliverables.length > 0
        ? (override.deliverables as string[])
        : [...base.deliverables];

    return {
      ...base,
      title: override.title?.trim() || base.title,
      subtitle: override.subtitle?.trim() || base.subtitle,
      durationLabel: override.duration_label?.trim() || base.durationLabel,
      statedValueUsd:
        validValuationStatus === "approved" && typeof override.stated_value_usd === "number"
          ? override.stated_value_usd
          : null,
      valuationStatus: validValuationStatus,
      benefitType: validBenefitType,
      deliverables: parsedDeliverables,
      qualificationNote: override.qualification_note?.trim() || base.qualificationNote,
      sortOrder: typeof override.sort_order === "number" ? override.sort_order : base.sortOrder,
      updatedAt: override.updated_at ?? null,
    };
  }).sort((a, b) => a.sortOrder - b.sortOrder);
}
