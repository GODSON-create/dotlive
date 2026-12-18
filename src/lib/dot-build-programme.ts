import { z } from "zod";
import {
  DOT_BUILD_VENTURE_APPLICATION_FEE_NGN,
  DOT_BUILD_VENTURE_APPLICATION_FEE_USD,
  type BenefitType,
} from "./dot-build-package";
import type {
  BuilderExperienceLevel,
  DotBuildEntryRoute,
  DotBuildRole,
} from "./dot-build-waitlist";

/**
 * Pure domain logic, state machines, security validators, typed DB contracts, and
 * Zod schemas for DOT BUILD 2027 operating infrastructure.
 */

export const RESOURCE_TYPES = [
  "dot_build_education",
  "griot_ai_premium",
  "google_ai_pro",
  "industry_expertise",
  "avantage_builder_support",
  "visibility_and_distribution",
  "hub_access",
  "equipment_allocation",
] as const;

export type DotBuildResourceType = (typeof RESOURCE_TYPES)[number];

export const ENTITLEMENT_STATUSES = [
  "promised",
  "allocated",
  "activated",
  "delivered",
  "suspended",
  "revoked",
] as const;

export type EntitlementStatus = (typeof ENTITLEMENT_STATUSES)[number];

export const RESOURCE_CATALOG_META: Record<
  DotBuildResourceType,
  {
    label: string;
    benefitType: BenefitType;
    defaultDuration: string;
    autoPromiseOnAdmission: boolean;
    description: string;
  }
> = {
  dot_build_education: {
    label: "DOT BUILD Education Curriculum",
    benefitType: "guaranteed",
    defaultDuration: "90-day cohort + programme access",
    autoPromiseOnAdmission: true,
    description:
      "Practical venture creation, AI integration & commercialisation curriculum ($10,000 intended stated value).",
  },
  griot_ai_premium: {
    label: "GRIOT AI Premium",
    benefitType: "guaranteed",
    defaultDuration: "3 months",
    autoPromiseOnAdmission: true,
    description:
      "3 months of premium GRIOT AI research, planning, product & operational assistance.",
  },
  google_ai_pro: {
    label: "Google AI Pro (Individual Subscription)",
    benefitType: "guaranteed",
    defaultDuration: "3 months",
    autoPromiseOnAdmission: true,
    description:
      "3 months individual Google AI Pro subscription (distinct from Gemini API credits and GRIOT).",
  },
  industry_expertise: {
    label: "Industry Expertise & Clinics",
    benefitType: "opportunity_based",
    defaultDuration: "90-day cohort",
    autoPromiseOnAdmission: true,
    description: "Specialist operator reviews & sector clinics aligned to your target industry.",
  },
  avantage_builder_support: {
    label: "Avantage Builder Support",
    benefitType: "opportunity_based",
    defaultDuration: "90-day cohort",
    autoPromiseOnAdmission: true,
    description:
      "Structured execution, business & product development sessions with the Avantage team.",
  },
  visibility_and_distribution: {
    label: "Visibility & Distribution (DOT & Ping)",
    benefitType: "opportunity_based",
    defaultDuration: "90-day cohort + Demo",
    autoPromiseOnAdmission: true,
    description:
      "Eligible venture spotlights, Ping distribution & partner/evaluator presentation slots.",
  },
  hub_access: {
    label: "Physical Development Hub Access",
    benefitType: "conditional",
    defaultDuration: "Subject to confirmed regional allocation",
    autoPromiseOnAdmission: false,
    description:
      "Conditional workspace & high-speed connectivity — allocated only where confirmed capacity exists.",
  },
  equipment_allocation: {
    label: "Shared Equipment Allocation",
    benefitType: "conditional",
    defaultDuration: "Subject to confirmed allocation",
    autoPromiseOnAdmission: false,
    description:
      "Conditional hardware/equipment allocation — strictly subject to confirmed availability.",
  },
};

export const SPRINT_PHASES = [
  {
    key: "days_1_30",
    label: "Days 1–30 · Discover & Design",
    shortLabel: "Days 1–30",
    goals: [
      "Identify & validate an important operational industry problem",
      "Map current process & quantify inefficiencies",
      "Produce solution concept plus technical & commercial roadmap",
    ],
  },
  {
    key: "days_31_60",
    label: "Days 31–60 · Build & Test",
    shortLabel: "Days 31–60",
    goals: [
      "Build core solution & integrate relevant AI capabilities",
      "Test with real users / operational stakeholders",
      "Measure performance & document technical/commercial progress",
    ],
  },
  {
    key: "days_61_90",
    label: "Days 61–90 · Deploy & Demonstrate",
    shortLabel: "Days 61–90",
    goals: [
      "Conduct operational pilot where feasible",
      "Demonstrate measurable results & commercialisation plan",
      "Submit venture dossier & present to programme evaluators",
    ],
  },
] as const;

export type SprintPhaseKey = (typeof SPRINT_PHASES)[number]["key"];

export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "fee_pending",
  "under_review",
  "shortlisted",
  "admitted",
  "waitlisted",
  "rejected",
  "withdrawn",
] as const;

export type DotBuildApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const ADMISSION_STATUSES = [
  "pending",
  "admitted",
  "waitlisted",
  "declined",
  "withdrawn",
] as const;

export type DotBuildAdmissionStatus = (typeof ADMISSION_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "pending",
  "paid",
  "waived",
  "failed",
  "refunded",
] as const;

export type DotBuildPaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type TechnicalStatus =
  "concept" | "architecture" | "prototype" | "mvp" | "pilot" | "production";

export type DeliverableType =
  | "milestone"
  | "task"
  | "progress_report"
  | "expert_session"
  | "pilot_evidence"
  | "dossier_submission";

export type EvaluationStage =
  | "preliminary_waitlist"
  | "official_application"
  | "sprint_30_review"
  | "sprint_60_review"
  | "final_evaluation";

export type EvaluationRecommendation =
  "advance" | "admit" | "hold" | "revise" | "decline" | "consider_investment";

export type InvestmentReadinessStatus =
  "not_evaluated" | "reviewing" | "investment_ready" | "committee_review" | "approved" | "declined";

export type InvestmentDecisionStatus = "pending" | "approved" | "declined" | "deferred";
export type InvestmentAgreementStatus = "none" | "term_sheet" | "drafting" | "signed" | "cancelled";
export type InvestmentDisbursementStatus =
  "not_started" | "scheduled" | "partial" | "disbursed" | "held";

/* ===================== Typed Row Contracts (Zero `any`) ===================== */

export interface DotBuildVentureSummaryRow {
  id: string;
  slug: string;
  name: string;
  sector: string;
  country: string;
  stage: string;
  lifecycle_status: string;
}

export interface DotBuildWaitlistRow {
  id: string;
  cohort: string;
  reference_code: string;
  user_id: string | null;
  entry_route?: DotBuildEntryRoute | null;
  full_name: string;
  email: string;
  country: string;
  city: string | null;
  builder_role: DotBuildRole;
  experience_level?: BuilderExperienceLevel | null;
  weekly_availability_hours?: number | null;
  skills?: string[] | null;
  venture_name: string | null;
  industry: string;
  venture_stage: string;
  problem_and_solution: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface DotBuildBuilderProfileRow {
  id: string;
  cohort: string;
  user_id: string;
  waitlist_id: string | null;
  entry_route: DotBuildEntryRoute;
  primary_role: DotBuildRole;
  skills: string[];
  interests: string[];
  target_industries: string[];
  experience_level: BuilderExperienceLevel;
  years_experience: number | null;
  availability_hours_per_week: number;
  availability_notes: string | null;
  portfolio_url: string | null;
  bio_summary: string | null;
  matching_opt_in: boolean;
  application_status: string;
  admission_status: DotBuildAdmissionStatus;
  programme_status: string;
  assigned_venture_id: string | null;
  admitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DotBuildApplicationRow {
  id: string;
  cohort: string;
  application_code: string;
  applicant_user_id: string;
  venture_id: string | null;
  entry_route: DotBuildEntryRoute;
  venture_name: string | null;
  industry: string;
  country: string;
  problem_statement: string;
  current_operational_process: string | null;
  proposed_ai_solution: string;
  target_impact_metrics: string | null;
  business_model: string | null;
  technical_status: TechnicalStatus;
  open_roles_needed: string[];
  seeking_builders: boolean;
  evidence_links: string[];
  fee_required: boolean;
  status: DotBuildApplicationStatus;
  submitted_at: string | null;
  decided_at: string | null;
  decision_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DotBuildPaymentRow {
  id: string;
  cohort: string;
  application_id: string;
  venture_id: string | null;
  payer_user_id: string;
  currency: "USD" | "NGN";
  amount_minor: number;
  amount_display: string;
  payment_channel: string;
  provider_reference: string | null;
  status: DotBuildPaymentStatus;
  paid_at: string | null;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DotBuildTeamMatchRow {
  id: string;
  cohort: string;
  application_id: string;
  venture_id: string | null;
  team_lead_user_id: string;
  builder_user_id: string;
  initiated_by: string;
  proposed_role: string;
  matched_skills: string[];
  match_score: number;
  builder_consent: ConsentValue;
  builder_consented_at: string | null;
  team_lead_consent: ConsentValue;
  team_lead_consented_at: string | null;
  equity_notice_acknowledged: boolean;
  status: MatchStatus;
  message: string | null;
  decision_note: string | null;
  matched_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DotBuildDeliverableRow {
  id: string;
  cohort: string;
  application_id: string | null;
  venture_id: string | null;
  builder_user_id: string;
  sprint_phase: SprintPhaseKey;
  deliverable_type: DeliverableType;
  title: string;
  description: string;
  evidence_url: string | null;
  status: string;
  reviewer_notes: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DotBuildEntitlementRow {
  id: string;
  cohort: string;
  builder_user_id: string;
  venture_id: string | null;
  resource_type: DotBuildResourceType;
  benefit_type: BenefitType;
  status: EntitlementStatus;
  duration_label: string | null;
  provider_reference: string | null;
  allocation_notes: string | null;
  promised_at: string;
  allocated_at: string | null;
  activated_at: string | null;
  delivered_at: string | null;
  updated_at: string;
}

export interface DotBuildEvaluationSummaryRow {
  id: string;
  application_id?: string;
  evaluation_stage: EvaluationStage;
  problem_significance_score: number;
  operational_impact_score: number;
  ai_depth_score: number;
  execution_capability_score: number;
  evidence_quality_score: number;
  commercial_viability_score: number;
  overall_score: number;
  recommendation: EvaluationRecommendation;
  feedback_summary: string;
  created_at: string;
}

export interface DotBuildInvestmentRecordRow {
  id: string;
  application_id: string;
  venture_id: string | null;
  readiness_status: InvestmentReadinessStatus;
  dossier_url: string | null;
  reviewer_feedback: string | null;
  decision_status: InvestmentDecisionStatus;
  agreement_status: InvestmentAgreementStatus;
  agreement_reference: string | null;
  approved_amount_usd: number | null;
  disbursement_status: InvestmentDisbursementStatus;
  disbursed_amount_usd: number | null;
  disbursement_notes: string | null;
  updated_at: string;
}

export interface DotBuildAuditLogRow {
  id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  reason: string | null;
  created_at: string;
}

export interface OpenVentureMatchItem {
  id: string;
  application_code: string;
  applicant_user_id: string;
  venture_id: string | null;
  venture_name: string | null;
  industry: string;
  country: string;
  technical_status: string;
  open_roles_needed: string[];
  problem_statement: string;
  status: string;
  lead_name: string;
  lead_dot_id: string | null;
  match_score: number;
  matched_skills: string[];
  industry_aligned: boolean;
}

export interface AvailableBuilderMatchItem {
  id: string;
  user_id: string;
  primary_role: string;
  skills: string[];
  target_industries: string[];
  experience_level: string;
  availability_hours_per_week: number;
  bio_summary: string | null;
  admission_status: string;
  display_name: string;
  dot_id: string | null;
  location: string | null;
}

/* ===================== Pure Security & Domain Rules ===================== */

/**
 * Permits empty strings, safe https/http URLs, or internal DOT document storage URIs
 * (`storage://documents/...`). Strictly blocks `javascript:`, `data:`, `vbscript:`, etc.
 */
export function isSafeHttpsOrStorageUrl(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("storage://documents/")) {
    return !trimmed.includes("..") && trimmed.length <= 500;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function canEditApplicationStatus(status: DotBuildApplicationStatus): boolean {
  return status === "draft" || status === "submitted" || status === "fee_pending";
}

export function canMutatePaymentIntent(status: DotBuildPaymentStatus): boolean {
  return status === "unpaid" || status === "pending" || status === "failed";
}

export interface ApplicationFeeRule {
  feeRequired: boolean;
  currency: "USD" | "NGN" | null;
  amountMinor: number;
  amountDisplay: string;
  scopeNote: string;
}

/**
 * Enforces DOT BUILD 2027 fee separation policy:
 * - Route A (existing_venture): $200 USD (₦300,000 for Nigeria) per venture application.
 * - Route B (individual_builder): FREE to enter contributor-matching pool (feeRequired = false).
 * - Never billed through DOT wallet credits or confused with Ping Builder Plus.
 */
export function computeApplicationFeeRequirement(
  entryRoute: DotBuildEntryRoute,
  country: string,
): ApplicationFeeRule {
  if (entryRoute === "individual_builder") {
    return {
      feeRequired: false,
      currency: null,
      amountMinor: 0,
      amountDisplay: "$0 (Free Contributor Matching Pool)",
      scopeNote:
        "Individual builders registering for team matching are not charged the per-venture application fee.",
    };
  }

  const isNigeria = country.trim().toLowerCase() === "nigeria";
  if (isNigeria) {
    return {
      feeRequired: true,
      currency: "NGN",
      amountMinor: DOT_BUILD_VENTURE_APPLICATION_FEE_NGN * 100,
      amountDisplay: `₦${DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()} (or $${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} USD)`,
      scopeNote:
        "Charged once per venture application — not per individual team member, separate from DOT wallet credits.",
    };
  }

  return {
    feeRequired: true,
    currency: "USD",
    amountMinor: DOT_BUILD_VENTURE_APPLICATION_FEE_USD * 100,
    amountDisplay: `$${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} USD`,
    scopeNote:
      "Charged once per venture application — not per individual team member, separate from DOT wallet credits.",
  };
}

export type ConsentValue = "pending" | "accepted" | "declined";
export type MatchStatus =
  "pending" | "builder_accepted" | "lead_accepted" | "matched" | "declined" | "withdrawn";

/**
 * Mutual-consent team matching state machine.
 */
export function resolveMatchConsentTransition(params: {
  builderUserId: string;
  teamLeadUserId: string;
  actor: "builder" | "venture_lead";
  decision: "accepted" | "declined";
  currentBuilderConsent: ConsentValue;
  currentLeadConsent: ConsentValue;
  equityNoticeAcknowledged: boolean;
}):
  | {
      ok: true;
      builderConsent: ConsentValue;
      teamLeadConsent: ConsentValue;
      status: MatchStatus;
    }
  | { ok: false; error: string } {
  if (params.builderUserId === params.teamLeadUserId) {
    return { ok: false, error: "A user cannot team-match with themselves." };
  }
  if (params.decision !== "declined" && !params.equityNoticeAcknowledged) {
    return {
      ok: false,
      error:
        "You must acknowledge that team matching requires mutual consent and does not automatically confer founder status or equity.",
    };
  }

  const nextBuilderConsent: ConsentValue =
    params.actor === "builder" ? params.decision : params.currentBuilderConsent;
  const nextLeadConsent: ConsentValue =
    params.actor === "venture_lead" ? params.decision : params.currentLeadConsent;

  if (nextBuilderConsent === "declined" || nextLeadConsent === "declined") {
    return {
      ok: true,
      builderConsent: nextBuilderConsent,
      teamLeadConsent: nextLeadConsent,
      status: "declined",
    };
  }

  if (nextBuilderConsent === "accepted" && nextLeadConsent === "accepted") {
    return {
      ok: true,
      builderConsent: nextBuilderConsent,
      teamLeadConsent: nextLeadConsent,
      status: "matched",
    };
  }

  if (nextBuilderConsent === "accepted") {
    return {
      ok: true,
      builderConsent: nextBuilderConsent,
      teamLeadConsent: nextLeadConsent,
      status: "builder_accepted",
    };
  }

  if (nextLeadConsent === "accepted") {
    return {
      ok: true,
      builderConsent: nextBuilderConsent,
      teamLeadConsent: nextLeadConsent,
      status: "lead_accepted",
    };
  }

  return {
    ok: true,
    builderConsent: nextBuilderConsent,
    teamLeadConsent: nextLeadConsent,
    status: "pending",
  };
}

/**
 * Deterministic skills + sector + availability compatibility scorer (0..100).
 */
export function computeBuilderVentureMatchScore(params: {
  builderSkills: readonly string[];
  builderIndustries: readonly string[];
  builderHoursPerWeek: number;
  ventureOpenRoles: readonly string[];
  ventureIndustry: string;
}): { score: number; matchedSkills: string[]; industryAligned: boolean } {
  const normSkills = new Set(params.builderSkills.map((s) => s.trim().toLowerCase()));
  const matchedSkills: string[] = [];

  for (const role of params.ventureOpenRoles) {
    const lowerRole = role.trim().toLowerCase();
    for (const skill of params.builderSkills) {
      const lowerSkill = skill.trim().toLowerCase();
      if (
        lowerSkill === lowerRole ||
        lowerRole.includes(lowerSkill) ||
        lowerSkill.includes(lowerRole)
      ) {
        if (!matchedSkills.includes(skill)) matchedSkills.push(skill);
      }
    }
  }

  const industryAligned = params.builderIndustries.some(
    (ind) => ind.trim().toLowerCase() === params.ventureIndustry.trim().toLowerCase(),
  );

  const roleDenominator = Math.max(1, Math.min(3, params.ventureOpenRoles.length));
  const skillPoints =
    params.ventureOpenRoles.length === 0
      ? Math.min(35, normSkills.size * 10)
      : Math.round(Math.min(1, matchedSkills.length / roleDenominator) * 60);
  const industryPoints = industryAligned ? 25 : 0;
  const availabilityPoints =
    params.builderHoursPerWeek >= 25 ? 15 : params.builderHoursPerWeek >= 15 ? 10 : 5;

  return {
    score: Math.min(100, skillPoints + industryPoints + availabilityPoints),
    matchedSkills,
    industryAligned,
  };
}

const VALID_ENTITLEMENT_TRANSITIONS: Record<EntitlementStatus, readonly EntitlementStatus[]> = {
  promised: ["allocated", "suspended", "revoked"],
  allocated: ["activated", "delivered", "suspended", "revoked"],
  activated: ["delivered", "suspended", "revoked"],
  delivered: ["revoked"],
  suspended: ["promised", "allocated", "activated", "revoked"],
  revoked: ["promised"],
};

export function validateEntitlementTransition(
  from: EntitlementStatus,
  to: EntitlementStatus,
): { ok: true } | { ok: false; error: string } {
  if (from === to) return { ok: true };
  if (VALID_ENTITLEMENT_TRANSITIONS[from].includes(to)) {
    return { ok: true };
  }
  return {
    ok: false,
    error: `Cannot transition resource entitlement directly from '${from}' to '${to}'. Follow promised → allocated → activated → delivered.`,
  };
}

export interface EvaluationRubricScores {
  problemSignificanceScore: number;
  operationalImpactScore: number;
  aiDepthScore: number;
  executionCapabilityScore: number;
  evidenceQualityScore: number;
  commercialViabilityScore: number;
}

export function computeEvaluationOverallScore(rubric: EvaluationRubricScores): number {
  const total =
    rubric.problemSignificanceScore * 0.2 +
    rubric.operationalImpactScore * 0.2 +
    rubric.aiDepthScore * 0.15 +
    rubric.executionCapabilityScore * 0.15 +
    rubric.evidenceQualityScore * 0.15 +
    rubric.commercialViabilityScore * 0.15;
  return Math.round(total * 20 * 100) / 100;
}

export function canManageDotBuildProgramme(roles: readonly string[]): boolean {
  return roles.includes("admin") || roles.includes("super_admin");
}

export function canReviewDotBuildSubmissions(roles: readonly string[]): boolean {
  return roles.includes("admin") || roles.includes("super_admin") || roles.includes("moderator");
}

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function generateApplicationCode(seedBytes?: Uint8Array): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(6);
  if (seedBytes && seedBytes.length >= 6) {
    bytes.set(seedBytes.slice(0, 6));
  } else if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i]! % alphabet.length];
  }
  return `DBA27-${suffix}`;
}

/* =========================== Zod Schemas =========================== */

const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isSafeHttpsOrStorageUrl, "Use a valid https:// URL or DOT document storage path");

export const upsertBuilderProfileSchema = z.object({
  entryRoute: z.enum(["existing_venture", "individual_builder"]),
  primaryRole: z.enum([
    "founder",
    "technical_builder",
    "operator",
    "innovator_researcher",
    "existing_venture_lead",
  ]),
  skills: z.array(z.string().trim().min(2).max(80)).max(12).default([]),
  interests: z.array(z.string().trim().min(2).max(80)).max(12).default([]),
  targetIndustries: z.array(z.string().trim().min(2).max(80)).min(1).max(6),
  experienceLevel: z.enum(["early_builder", "mid_level", "senior_operator", "repeat_founder"]),
  yearsExperience: z.number().int().min(0).max(60).nullable().optional(),
  availabilityHoursPerWeek: z.number().int().min(5).max(80),
  availabilityNotes: z.string().trim().max(400).optional().or(z.literal("")),
  portfolioUrl: safeUrlSchema.optional().or(z.literal("")),
  bioSummary: z.string().trim().max(1200).optional().or(z.literal("")),
  matchingOptIn: z.boolean().default(true),
});

export const upsertApplicationSchema = z.object({
  applicationId: z.string().uuid().optional(),
  entryRoute: z.enum(["existing_venture", "individual_builder"]),
  ventureId: z.string().uuid().nullable().optional(),
  ventureName: z.string().trim().max(140).optional().or(z.literal("")),
  industry: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80),
  problemStatement: z.string().trim().min(20).max(3000),
  currentOperationalProcess: z.string().trim().max(2000).optional().or(z.literal("")),
  proposedAiSolution: z.string().trim().min(20).max(3000),
  targetImpactMetrics: z.string().trim().max(1500).optional().or(z.literal("")),
  businessModel: z.string().trim().max(1500).optional().or(z.literal("")),
  technicalStatus: z.enum(["concept", "architecture", "prototype", "mvp", "pilot", "production"]),
  teamMembers: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        role: z.string().trim().min(1).max(100),
        responsibility: z.string().trim().max(240).optional(),
      }),
    )
    .max(20)
    .default([]),
  openRolesNeeded: z.array(z.string().trim().min(2).max(80)).max(10).default([]),
  seekingBuilders: z.boolean().default(false),
  evidenceLinks: z.array(safeUrlSchema).max(10).default([]),
  submitNow: z.boolean().default(false),
});

export const recordApplicationPaymentSchema = z.object({
  applicationId: z.string().uuid(),
  currency: z.enum(["USD", "NGN"]),
  paymentChannel: z.enum(["paystack", "bank_transfer", "invoice"]),
  providerReference: z.string().trim().min(4).max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const proposeTeamMatchSchema = z.object({
  applicationId: z.string().uuid(),
  builderUserId: z.string().uuid(),
  proposedRole: z.string().trim().min(2).max(100),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
  equityNoticeAcknowledged: z.boolean().refine((v) => v === true, {
    message:
      "Confirm that team matching requires mutual consent and does not automatically grant founder status or equity.",
  }),
});

export const respondTeamMatchSchema = z
  .object({
    matchId: z.string().uuid(),
    decision: z.enum(["accepted", "declined"]),
    decisionNote: z.string().trim().max(1000).optional().or(z.literal("")),
    equityNoticeAcknowledged: z.boolean().default(false),
  })
  .refine((d) => d.decision === "declined" || d.equityNoticeAcknowledged === true, {
    message:
      "Confirm that team matching does not automatically confer founder status, equity, or ownership rights.",
    path: ["equityNoticeAcknowledged"],
  });

export const upsertDeliverableSchema = z.object({
  id: z.string().uuid().optional(),
  applicationId: z.string().uuid().nullable().optional(),
  ventureId: z.string().uuid().nullable().optional(),
  sprintPhase: z.enum(["days_1_30", "days_31_60", "days_61_90"]),
  deliverableType: z.enum([
    "milestone",
    "task",
    "progress_report",
    "expert_session",
    "pilot_evidence",
    "dossier_submission",
  ]),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(3000),
  evidenceUrl: safeUrlSchema.optional().or(z.literal("")),
  status: z.enum(["not_started", "in_progress", "submitted"]).default("in_progress"),
});

export const adminEntitlementSchema = z.object({
  builderUserId: z.string().uuid(),
  ventureId: z.string().uuid().nullable().optional(),
  resourceType: z.enum(RESOURCE_TYPES),
  status: z.enum(ENTITLEMENT_STATUSES),
  durationLabel: z.string().trim().max(100).optional(),
  providerReference: z.string().trim().max(200).optional(),
  allocationNotes: z.string().trim().max(1000).optional(),
  reason: z.string().trim().min(3).max(500),
});

export const submitEvaluationSchema = z.object({
  applicationId: z.string().uuid(),
  evaluationStage: z.enum([
    "preliminary_waitlist",
    "official_application",
    "sprint_30_review",
    "sprint_60_review",
    "final_evaluation",
  ]),
  problemSignificanceScore: z.number().int().min(1).max(5),
  operationalImpactScore: z.number().int().min(1).max(5),
  aiDepthScore: z.number().int().min(1).max(5),
  executionCapabilityScore: z.number().int().min(1).max(5),
  evidenceQualityScore: z.number().int().min(1).max(5),
  commercialViabilityScore: z.number().int().min(1).max(5),
  recommendation: z.enum(["advance", "admit", "hold", "revise", "decline", "consider_investment"]),
  feedbackSummary: z.string().trim().min(10).max(3000),
  privateNotes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const upsertInvestmentRecordSchema = z.object({
  applicationId: z.string().uuid(),
  readinessStatus: z.enum([
    "not_evaluated",
    "reviewing",
    "investment_ready",
    "committee_review",
    "approved",
    "declined",
  ]),
  dossierUrl: safeUrlSchema.optional().or(z.literal("")),
  reviewerFeedback: z.string().trim().max(3000).optional().or(z.literal("")),
  decisionStatus: z.enum(["pending", "approved", "declined", "deferred"]),
  agreementStatus: z.enum(["none", "term_sheet", "drafting", "signed", "cancelled"]),
  agreementReference: z.string().trim().max(160).optional().or(z.literal("")),
  approvedAmountUsd: z.number().nonnegative().nullable().optional(),
  disbursementStatus: z.enum(["not_started", "scheduled", "partial", "disbursed", "held"]),
  disbursedAmountUsd: z.number().nonnegative().nullable().optional(),
  disbursementNotes: z.string().trim().max(1500).optional().or(z.literal("")),
  reason: z.string().trim().min(3).max(500),
});
