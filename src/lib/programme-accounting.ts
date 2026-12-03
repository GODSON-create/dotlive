import { z } from "zod";
import type { BenefitType } from "./dot-build-package";

/**
 * Multi-Programme Accounting & Valuation-Integrity Engine.
 *
 * Allocations:
 *  1. DOT BUILD 2027 (`dot_build_2027`):
 *       10,000 target participants x $100,000 stated value = $1,000,000,000 ($1B)
 *  2. Wider Builder Development Network (`builder_dev_network`):
 *       1,000,000 target participants x $10,000 stated value = $10,000,000,000 ($10B)
 *  Combined stated allocation: $11,000,000,000 ($11B)
 *
 * Non-negotiable accounting invariants:
 *  - One canonical DOT identity (`auth.users.id`) may hold multiple programme enrolments.
 *  - Unique participant counts NEVER double-count overlapping individuals across programmes.
 *  - Stated package value, actual resource delivery, cash expenditure, and funding raised
 *    are NEVER merged or misrepresented as interchangeable cash figures.
 *  - Unapproved valuations remain explicitly `pending_internal_valuation` and cannot be
 *    presented as verified or delivered.
 */

export const PROGRAMME_KEYS = ["dot_build_2027", "builder_dev_network"] as const;
export type ProgrammeKey = (typeof PROGRAMME_KEYS)[number];

export const VALUATION_APPROVAL_STATUSES = [
  "pending_internal_valuation",
  "independently_reviewed",
  "approved",
  "rejected",
] as const;
export type ValuationApprovalStatus = (typeof VALUATION_APPROVAL_STATUSES)[number];

export const COMPONENT_DELIVERY_STATUSES = [
  "not_started",
  "pilot",
  "active",
  "constrained",
  "paused",
  "completed",
] as const;
export type ComponentDeliveryStatus = (typeof COMPONENT_DELIVERY_STATUSES)[number];

export const PARTICIPANT_ENTITLEMENT_STATUSES = [
  "promised",
  "allocated",
  "activated",
  "delivered",
  "suspended",
  "revoked",
] as const;
export type ParticipantEntitlementStatus = (typeof PARTICIPANT_ENTITLEMENT_STATUSES)[number];

export const ENROLLMENT_STATUSES = [
  "waitlisted",
  "applied",
  "admitted",
  "active",
  "completed",
  "suspended",
  "withdrawn",
  "revoked",
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const ACTIVE_ENROLLMENT_STATUSES: readonly EnrollmentStatus[] = [
  "admitted",
  "active",
  "completed",
];

export const FINANCIAL_LEDGER_CATEGORIES = [
  "cash_expenditure",
  "funding_raised",
  "partner_in_kind_grant",
  "application_fee_revenue",
  "seed_investment_disbursed",
] as const;
export type FinancialLedgerCategory = (typeof FINANCIAL_LEDGER_CATEGORIES)[number];

export interface ProgrammeAllocationDefinition {
  programmeKey: ProgrammeKey;
  name: string;
  shortName: string;
  targetParticipants: number;
  statedPackageValueUsd: number;
  totalStatedAllocationUsd: number;
  durationDays: number | null;
}

export const DOT_PROGRAMMES_CATALOG: Record<ProgrammeKey, ProgrammeAllocationDefinition> = {
  dot_build_2027: {
    programmeKey: "dot_build_2027",
    name: "DOT BUILD 2027",
    shortName: "DOT BUILD 2027",
    targetParticipants: 10_000,
    statedPackageValueUsd: 100_000,
    totalStatedAllocationUsd: 1_000_000_000,
    durationDays: 90,
  },
  builder_dev_network: {
    programmeKey: "builder_dev_network",
    name: "Wider Builder Development Network",
    shortName: "Builder Network",
    targetParticipants: 1_000_000,
    statedPackageValueUsd: 10_000,
    totalStatedAllocationUsd: 10_000_000_000,
    durationDays: null,
  },
};

export const COMBINED_STATED_PROGRAMME_ALLOCATION_USD =
  DOT_PROGRAMMES_CATALOG.dot_build_2027.totalStatedAllocationUsd +
  DOT_PROGRAMMES_CATALOG.builder_dev_network.totalStatedAllocationUsd; // $11,000,000,000

export interface ProgrammePackageComponentIntegrity {
  programmeKey: ProgrammeKey;
  componentKey: string;
  code: string;
  title: string;
  description: string;
  quantityLabel: string;
  quantityNumeric: number;
  durationLabel: string;
  independentReferenceValuationUsd: number | null;
  evidenceSource: string | null;
  approvalStatus: ValuationApprovalStatus;
  benefitType: BenefitType;
  deliveryResponsibility: string;
  capacityLimit: number | null;
  eligibilityCriteria: string;
  actualDeliveryStatus: ComponentDeliveryStatus;
}

export const programmeComponentIntegritySchema = z
  .object({
    programmeKey: z.enum(PROGRAMME_KEYS),
    componentKey: z.string().regex(/^[a-z0-9_]{3,60}$/),
    code: z.string().trim().min(1).max(8),
    title: z.string().trim().min(2).max(140),
    description: z.string().trim().min(5).max(1000),
    quantityLabel: z.string().trim().min(1).max(120),
    quantityNumeric: z.number().int().positive(),
    durationLabel: z.string().trim().min(2).max(120),
    independentReferenceValuationUsd: z.number().int().positive().nullable(),
    evidenceSource: z.string().trim().max(500).nullable(),
    approvalStatus: z.enum(VALUATION_APPROVAL_STATUSES),
    benefitType: z.enum(["guaranteed", "conditional", "opportunity_based"]),
    deliveryResponsibility: z.string().trim().min(2).max(160),
    capacityLimit: z.number().int().positive().nullable(),
    eligibilityCriteria: z.string().trim().min(5).max(500),
    actualDeliveryStatus: z.enum(COMPONENT_DELIVERY_STATUSES),
  })
  .superRefine((val, ctx) => {
    if (val.approvalStatus === "approved") {
      if (val.independentReferenceValuationUsd === null) {
        ctx.addIssue({
          code: "custom",
          path: ["independentReferenceValuationUsd"],
          message: "Approved components must carry a verified positive reference valuation.",
        });
      }
      if (!val.evidenceSource || val.evidenceSource.trim().length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["evidenceSource"],
          message: "Approved valuations require a documented evidence source.",
        });
      }
    }
    if (
      (val.approvalStatus === "pending_internal_valuation" || val.approvalStatus === "rejected") &&
      val.independentReferenceValuationUsd !== null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["independentReferenceValuationUsd"],
        message: "Pending or rejected components must keep valuation null (never fabricated).",
      });
    }
  });

export interface ProgrammeEnrollmentRecord {
  userId: string;
  programmeKey: ProgrammeKey;
  status: EnrollmentStatus;
}

export interface ProgrammeOverlapReport {
  byProgramme: Record<
    ProgrammeKey,
    {
      activeParticipants: number;
      pipelineApplicants: number;
      targetParticipants: number;
      utilizationPct: number;
    }
  >;
  grossActiveEnrolments: number;
  uniqueActiveIndividuals: number;
  overlapActiveIndividuals: number;
  dotBuildOnlyIndividuals: number;
  networkOnlyIndividuals: number;
}

/**
 * Computes programme-specific participant counts, unique individual reach, and cross-programme
 * overlap strictly without double-counting individuals who belong to both DOT BUILD 2027
 * and the Wider Builder Development Network.
 */
export function computeProgrammeOverlapReport(
  enrollments: readonly ProgrammeEnrollmentRecord[],
): ProgrammeOverlapReport {
  const activeDotBuild = new Set<string>();
  const activeNetwork = new Set<string>();
  const pipelineDotBuild = new Set<string>();
  const pipelineNetwork = new Set<string>();

  for (const row of enrollments) {
    const isActive = ACTIVE_ENROLLMENT_STATUSES.includes(row.status);
    const isPipeline = row.status === "waitlisted" || row.status === "applied";

    if (row.programmeKey === "dot_build_2027") {
      if (isActive) activeDotBuild.add(row.userId);
      else if (isPipeline) pipelineDotBuild.add(row.userId);
    } else if (row.programmeKey === "builder_dev_network") {
      if (isActive) activeNetwork.add(row.userId);
      else if (isPipeline) pipelineNetwork.add(row.userId);
    }
  }

  const allUniqueActive = new Set<string>([...activeDotBuild, ...activeNetwork]);
  let overlapActiveIndividuals = 0;
  for (const uid of activeDotBuild) {
    if (activeNetwork.has(uid)) overlapActiveIndividuals += 1;
  }

  const dotBuildOnlyIndividuals = activeDotBuild.size - overlapActiveIndividuals;
  const networkOnlyIndividuals = activeNetwork.size - overlapActiveIndividuals;

  return {
    byProgramme: {
      dot_build_2027: {
        activeParticipants: activeDotBuild.size,
        pipelineApplicants: pipelineDotBuild.size,
        targetParticipants: DOT_PROGRAMMES_CATALOG.dot_build_2027.targetParticipants,
        utilizationPct: Number(
          (
            (activeDotBuild.size / DOT_PROGRAMMES_CATALOG.dot_build_2027.targetParticipants) *
            100
          ).toFixed(4),
        ),
      },
      builder_dev_network: {
        activeParticipants: activeNetwork.size,
        pipelineApplicants: pipelineNetwork.size,
        targetParticipants: DOT_PROGRAMMES_CATALOG.builder_dev_network.targetParticipants,
        utilizationPct: Number(
          (
            (activeNetwork.size / DOT_PROGRAMMES_CATALOG.builder_dev_network.targetParticipants) *
            100
          ).toFixed(4),
        ),
      },
    },
    grossActiveEnrolments: activeDotBuild.size + activeNetwork.size,
    uniqueActiveIndividuals: allUniqueActive.size,
    overlapActiveIndividuals,
    dotBuildOnlyIndividuals,
    networkOnlyIndividuals,
  };
}

export interface ValuationIntegrityReport {
  programmeKey: ProgrammeKey;
  targetPackageUsd: number;
  approvedValuationUsd: number;
  independentlyReviewedUsd: number;
  unverifiedTargetGapUsd: number;
  verifiedSharePct: number;
  countsByApprovalStatus: Record<ValuationApprovalStatus, number>;
  missingEvidenceCount: number;
  canRepresentAsFullyVerified: boolean;
}

/**
 * Evaluates whether a programme package's stated target value is actually backed by
 * approved, evidence-supported component valuations.
 * `canRepresentAsFullyVerified` is true ONLY when 0 components are pending/rejected,
 * 0 approved components lack evidence, and approved totals reach the stated package target.
 */
export function computeValuationIntegrityReport(
  programmeKey: ProgrammeKey,
  components: readonly ProgrammePackageComponentIntegrity[],
): ValuationIntegrityReport {
  const programme = DOT_PROGRAMMES_CATALOG[programmeKey];
  const scoped = components.filter((c) => c.programmeKey === programmeKey);

  const countsByApprovalStatus: Record<ValuationApprovalStatus, number> = {
    pending_internal_valuation: 0,
    independently_reviewed: 0,
    approved: 0,
    rejected: 0,
  };

  let approvedValuationUsd = 0;
  let independentlyReviewedUsd = 0;
  let missingEvidenceCount = 0;

  for (const c of scoped) {
    countsByApprovalStatus[c.approvalStatus] += 1;
    const hasEvidence = Boolean(c.evidenceSource && c.evidenceSource.trim().length >= 5);
    if (!hasEvidence) missingEvidenceCount += 1;

    if (c.approvalStatus === "approved" && typeof c.independentReferenceValuationUsd === "number") {
      approvedValuationUsd += c.independentReferenceValuationUsd * c.quantityNumeric;
    } else if (
      c.approvalStatus === "independently_reviewed" &&
      typeof c.independentReferenceValuationUsd === "number"
    ) {
      independentlyReviewedUsd += c.independentReferenceValuationUsd * c.quantityNumeric;
    }
  }

  const unverifiedTargetGapUsd = Math.max(
    0,
    programme.statedPackageValueUsd - approvedValuationUsd,
  );
  const verifiedSharePct = Number(
    Math.min(100, (approvedValuationUsd / programme.statedPackageValueUsd) * 100).toFixed(2),
  );

  const canRepresentAsFullyVerified =
    scoped.length > 0 &&
    countsByApprovalStatus.pending_internal_valuation === 0 &&
    countsByApprovalStatus.independently_reviewed === 0 &&
    countsByApprovalStatus.rejected === 0 &&
    missingEvidenceCount === 0 &&
    approvedValuationUsd >= programme.statedPackageValueUsd;

  return {
    programmeKey,
    targetPackageUsd: programme.statedPackageValueUsd,
    approvedValuationUsd,
    independentlyReviewedUsd,
    unverifiedTargetGapUsd,
    verifiedSharePct,
    countsByApprovalStatus,
    missingEvidenceCount,
    canRepresentAsFullyVerified,
  };
}

export interface EntitlementAccountingInput {
  programmeKey: ProgrammeKey;
  status: ParticipantEntitlementStatus;
  approvedUnitValueUsd: number | null;
}

export interface FinancialLedgerInput {
  programmeKey: ProgrammeKey | null;
  category: FinancialLedgerCategory;
  amountUsd: number;
}

export interface FinancialSeparationSummary {
  /** Headline stated allocations ($1B + $10B = $11B) — NEVER treated as cash */
  statedAllocations: {
    dotBuild2027Usd: number;
    builderDevNetworkUsd: number;
    combinedStatedUsd: number;
  };
  /** Actual participant resource delivery tracked independently of stated target */
  resourceDelivery: {
    countsByStatus: Record<ParticipantEntitlementStatus, number>;
    deliveredApprovedStatedValueUsd: number;
  };
  /** Real audited financial flows — strictly separated from stated package value */
  actualFinancials: {
    cashExpenditureUsd: number;
    fundingRaisedUsd: number;
    partnerInKindGrantsUsd: number;
    applicationFeeRevenueUsd: number;
    seedInvestmentDisbursedUsd: number;
  };
}

export function computeFinancialSeparationSummary(
  entitlements: readonly EntitlementAccountingInput[],
  financialEntries: readonly FinancialLedgerInput[],
): FinancialSeparationSummary {
  const countsByStatus: Record<ParticipantEntitlementStatus, number> = {
    promised: 0,
    allocated: 0,
    activated: 0,
    delivered: 0,
    suspended: 0,
    revoked: 0,
  };

  let deliveredApprovedStatedValueUsd = 0;
  for (const ent of entitlements) {
    countsByStatus[ent.status] += 1;
    if (ent.status === "delivered" && typeof ent.approvedUnitValueUsd === "number") {
      deliveredApprovedStatedValueUsd += ent.approvedUnitValueUsd;
    }
  }

  let cashExpenditureUsd = 0;
  let fundingRaisedUsd = 0;
  let partnerInKindGrantsUsd = 0;
  let applicationFeeRevenueUsd = 0;
  let seedInvestmentDisbursedUsd = 0;

  for (const entry of financialEntries) {
    if (!Number.isFinite(entry.amountUsd) || entry.amountUsd < 0) continue;
    switch (entry.category) {
      case "cash_expenditure":
        cashExpenditureUsd += entry.amountUsd;
        break;
      case "funding_raised":
        fundingRaisedUsd += entry.amountUsd;
        break;
      case "partner_in_kind_grant":
        partnerInKindGrantsUsd += entry.amountUsd;
        break;
      case "application_fee_revenue":
        applicationFeeRevenueUsd += entry.amountUsd;
        break;
      case "seed_investment_disbursed":
        seedInvestmentDisbursedUsd += entry.amountUsd;
        break;
    }
  }

  return {
    statedAllocations: {
      dotBuild2027Usd: DOT_PROGRAMMES_CATALOG.dot_build_2027.totalStatedAllocationUsd,
      builderDevNetworkUsd: DOT_PROGRAMMES_CATALOG.builder_dev_network.totalStatedAllocationUsd,
      combinedStatedUsd: COMBINED_STATED_PROGRAMME_ALLOCATION_USD,
    },
    resourceDelivery: {
      countsByStatus,
      deliveredApprovedStatedValueUsd,
    },
    actualFinancials: {
      cashExpenditureUsd,
      fundingRaisedUsd,
      partnerInKindGrantsUsd,
      applicationFeeRevenueUsd,
      seedInvestmentDisbursedUsd,
    },
  };
}
