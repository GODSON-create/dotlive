import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DOT_BUILD_COHORT } from "./dot-build-waitlist";
import {
  DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS,
  DOT_BUILD_VENTURE_APPLICATION_FEE_NGN,
  DOT_BUILD_VENTURE_APPLICATION_FEE_USD,
  computePackageValuationSummary,
  mergePackageConfigRows,
  updatePackageComponentSchema,
} from "./dot-build-package";
import {
  RESOURCE_CATALOG_META,
  RESOURCE_TYPES,
  adminEntitlementSchema,
  canEditApplicationStatus,
  canManageDotBuildProgramme,
  canMutatePaymentIntent,
  canReviewDotBuildSubmissions,
  computeApplicationFeeRequirement,
  computeBuilderVentureMatchScore,
  computeEvaluationOverallScore,
  generateApplicationCode,
  proposeTeamMatchSchema,
  recordApplicationPaymentSchema,
  resolveMatchConsentTransition,
  respondTeamMatchSchema,
  submitEvaluationSchema,
  upsertApplicationSchema,
  upsertBuilderProfileSchema,
  upsertDeliverableSchema,
  upsertInvestmentRecordSchema,
  validateEntitlementTransition,
  type AvailableBuilderMatchItem,
  type ConsentValue,
  type DotBuildApplicationRow,
  type DotBuildAuditLogRow,
  type DotBuildBuilderProfileRow,
  type DotBuildDeliverableRow,
  type DotBuildEntitlementRow,
  type DotBuildEvaluationSummaryRow,
  type DotBuildInvestmentRecordRow,
  type DotBuildPaymentRow,
  type DotBuildResourceType,
  type DotBuildTeamMatchRow,
  type DotBuildVentureSummaryRow,
  type DotBuildWaitlistRow,
  type EntitlementStatus,
  type OpenVentureMatchItem,
} from "./dot-build-programme";

interface PostgrestErrorLike {
  code?: string;
  message?: string;
}

interface QueryResult<T> {
  data: T | null;
  error: PostgrestErrorLike | null;
}

/**
 * Strongly-typed minimal PostgREST builder interface for tables staged in migrations 0012–0013
 * that are not yet reflected in auto-generated `src/integrations/supabase/types.ts`.
 */
interface DynamicQueryBuilder<T = unknown> extends PromiseLike<QueryResult<T>> {
  select: (columns?: string) => DynamicQueryBuilder<T>;
  insert: (values: unknown) => DynamicQueryBuilder<T>;
  update: (values: Record<string, unknown>) => DynamicQueryBuilder<T>;
  upsert: (values: unknown, opts?: { onConflict?: string }) => DynamicQueryBuilder<T>;
  eq: (column: string, value: unknown) => DynamicQueryBuilder<T>;
  neq: (column: string, value: unknown) => DynamicQueryBuilder<T>;
  in: (column: string, values: readonly unknown[]) => DynamicQueryBuilder<T>;
  is: (column: string, value: null | boolean) => DynamicQueryBuilder<T>;
  or: (filter: string) => DynamicQueryBuilder<T>;
  order: (column: string, opts?: { ascending?: boolean }) => DynamicQueryBuilder<T>;
  limit: (count: number) => DynamicQueryBuilder<T>;
  single: () => Promise<QueryResult<T>>;
  maybeSingle: () => Promise<QueryResult<T>>;
}

interface DynamicSupabaseClient {
  from: <T = unknown>(table: string) => DynamicQueryBuilder<T>;
}

function asDynamicDb(client: unknown): DynamicSupabaseClient {
  return client as DynamicSupabaseClient;
}

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

function isMissingSchemaError(err: PostgrestErrorLike | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "42703" ||
    err.code === "PGRST204" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("Could not find the table")) ||
    Boolean(err.message?.includes("does not exist"))
  );
}

async function getCallerRoles(db: DynamicSupabaseClient, userId: string): Promise<string[]> {
  const { data } = await db
    .from<Array<{ role: string }>>("user_roles")
    .select("role")
    .eq("user_id", userId);
  return (data ?? []).map((r) => r.role);
}

async function assertAdmin(db: DynamicSupabaseClient, userId: string): Promise<string[]> {
  const roles = await getCallerRoles(db, userId);
  if (!canManageDotBuildProgramme(roles)) {
    throw new Error("Forbidden: DOT BUILD administrative role required.");
  }
  return roles;
}

async function assertReviewer(db: DynamicSupabaseClient, userId: string): Promise<string[]> {
  const roles = await getCallerRoles(db, userId);
  if (!canReviewDotBuildSubmissions(roles)) {
    throw new Error("Forbidden: DOT BUILD reviewer or admin role required.");
  }
  return roles;
}

async function writeAuditLog(
  db: DynamicSupabaseClient,
  entry: {
    actorUserId: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    beforeState?: unknown;
    afterState?: unknown;
    reason?: string | null;
  },
) {
  try {
    await db.from("dot_build_audit_log").insert({
      cohort: DOT_BUILD_COHORT,
      actor_user_id: entry.actorUserId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      before_state: entry.beforeState ?? null,
      after_state: entry.afterState ?? null,
      reason: entry.reason ?? null,
    });
  } catch {
    // Non-fatal if audit table is pending migration
  }
}

/* =========================================================================
   1. PARTICIPANT WORKSPACE LOADER
   ========================================================================= */

export const getMyDotBuildWorkspaceFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;
    const callerEmail = ((context.claims as { email?: string })?.email ?? "").trim().toLowerCase();

    const [ownedVenturesRes, waitlistByUserRes, packageRowsRes, flagRes] = await Promise.all([
      db
        .from<DotBuildVentureSummaryRow[]>("ventures")
        .select("id, slug, name, sector, country, stage, lifecycle_status")
        .eq("owner_id", userId)
        .order("updated_at", { ascending: false })
        .limit(20),
      db
        .from<DotBuildWaitlistRow>("dot_build_waitlist")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .or(
          callerEmail
            ? `user_id.eq.${userId},email_normalized.eq.${callerEmail}`
            : `user_id.eq.${userId}`,
        )
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from<Parameters<typeof mergePackageConfigRows>[0]>("dot_build_package_config")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("sort_order", { ascending: true }),
      db
        .from<{ key: string; enabled: boolean }>("platform_feature_flags")
        .select("key, enabled")
        .eq("key", "griot_enabled")
        .maybeSingle(),
    ]);

    const packageComponents =
      !packageRowsRes.error && Array.isArray(packageRowsRes.data) && packageRowsRes.data.length > 0
        ? mergePackageConfigRows(packageRowsRes.data)
        : DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS.map((c) => ({
            ...c,
            deliverables: [...c.deliverables],
          }));

    const [builderProfileRes, applicationsRes, matchesRes, deliverablesRes, entitlementsRes] =
      await Promise.all([
        db
          .from<DotBuildBuilderProfileRow>("dot_build_builder_profiles")
          .select("*")
          .eq("cohort", DOT_BUILD_COHORT)
          .eq("user_id", userId)
          .maybeSingle(),
        db
          .from<DotBuildApplicationRow[]>("dot_build_applications")
          .select("*")
          .eq("cohort", DOT_BUILD_COHORT)
          .eq("applicant_user_id", userId)
          .order("created_at", { ascending: false }),
        db
          .from<DotBuildTeamMatchRow[]>("dot_build_team_match_requests")
          .select("*")
          .eq("cohort", DOT_BUILD_COHORT)
          .or(`builder_user_id.eq.${userId},team_lead_user_id.eq.${userId}`)
          .order("updated_at", { ascending: false }),
        db
          .from<DotBuildDeliverableRow[]>("dot_build_cohort_deliverables")
          .select("*")
          .eq("cohort", DOT_BUILD_COHORT)
          .eq("builder_user_id", userId)
          .order("created_at", { ascending: false }),
        db
          .from<DotBuildEntitlementRow[]>("dot_build_resource_entitlements")
          .select("*")
          .eq("cohort", DOT_BUILD_COHORT)
          .eq("builder_user_id", userId)
          .order("created_at", { ascending: true }),
      ]);

    const schemaReady = !isMissingSchemaError(builderProfileRes.error);
    const applications: DotBuildApplicationRow[] = !applicationsRes.error
      ? (applicationsRes.data ?? [])
      : [];
    const primaryAppId = applications[0]?.id ?? null;

    let payment: DotBuildPaymentRow | null = null;
    let evaluations: DotBuildEvaluationSummaryRow[] = [];
    let investmentRecord: DotBuildInvestmentRecordRow | null = null;

    if (schemaReady && primaryAppId) {
      const [payRes, evalRes, invRes] = await Promise.all([
        db
          .from<DotBuildPaymentRow>("dot_build_application_payments")
          .select("*")
          .eq("application_id", primaryAppId)
          .maybeSingle(),
        // Strictly projects sanitized summary fields only — `private_notes` is never returned here.
        db
          .from<DotBuildEvaluationSummaryRow[]>("dot_build_evaluations")
          .select(
            "id, evaluation_stage, problem_significance_score, operational_impact_score, ai_depth_score, execution_capability_score, evidence_quality_score, commercial_viability_score, overall_score, recommendation, feedback_summary, created_at",
          )
          .eq("application_id", primaryAppId)
          .order("created_at", { ascending: false }),
        db
          .from<DotBuildInvestmentRecordRow>("dot_build_investment_records")
          .select("*")
          .eq("application_id", primaryAppId)
          .maybeSingle(),
      ]);
      payment = !payRes.error ? payRes.data : null;
      evaluations = !evalRes.error ? (evalRes.data ?? []) : [];
      investmentRecord = !invRes.error ? invRes.data : null;
    }

    return {
      schemaReady,
      griotEnabled: Boolean(!flagRes.error && flagRes.data?.enabled),
      waitlistEntry: !waitlistByUserRes.error ? waitlistByUserRes.data : null,
      builderProfile: !builderProfileRes.error ? builderProfileRes.data : null,
      myVentures: !ownedVenturesRes.error ? (ownedVenturesRes.data ?? []) : [],
      applications,
      primaryApplication: applications[0] ?? null,
      payment,
      teamMatches: !matchesRes.error ? (matchesRes.data ?? []) : [],
      deliverables: !deliverablesRes.error ? (deliverablesRes.data ?? []) : [],
      entitlements: !entitlementsRes.error ? (entitlementsRes.data ?? []) : [],
      evaluations,
      investmentRecord,
      packageComponents,
      packageSummary: computePackageValuationSummary(packageComponents),
    };
  });

/* =========================================================================
   2. BUILDER PROFILE, APPLICATION & SEPARATE PAYMENT RECORDING
   ========================================================================= */

export const upsertMyDotBuildProfileFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => upsertBuilderProfileSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;

    const payload = {
      cohort: DOT_BUILD_COHORT,
      user_id: userId,
      entry_route: data.entryRoute,
      primary_role: data.primaryRole,
      skills: data.skills,
      interests: data.interests,
      target_industries: data.targetIndustries,
      experience_level: data.experienceLevel,
      years_experience: data.yearsExperience ?? null,
      availability_hours_per_week: data.availabilityHoursPerWeek,
      availability_notes: data.availabilityNotes?.trim() || null,
      portfolio_url: data.portfolioUrl?.trim() || null,
      bio_summary: data.bioSummary?.trim() || null,
      matching_opt_in: data.matchingOptIn,
      updated_at: new Date().toISOString(),
    };

    const { data: saved, error } = await db
      .from<DotBuildBuilderProfileRow>("dot_build_builder_profiles")
      .upsert(payload, { onConflict: "cohort,user_id" })
      .select("*")
      .single();

    if (error || !saved) {
      if (isMissingSchemaError(error)) {
        throw new Error(
          "DOT BUILD 2027 operating database tables (migration 0013) are not yet applied to this environment.",
        );
      }
      throw new Error(error?.message ?? "Could not save builder profile.");
    }

    return { ok: true as const, profile: saved };
  });

export const upsertMyDotBuildApplicationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => upsertApplicationSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;

    if (data.ventureId) {
      const { data: venture } = await db
        .from<{ id: string; owner_id: string }>("ventures")
        .select("id, owner_id")
        .eq("id", data.ventureId)
        .maybeSingle();
      if (!venture) {
        throw new Error("Selected DOT venture record was not found.");
      }
      if (venture.owner_id !== userId) {
        const { data: member } = await db
          .from<{ id: string }>("venture_members")
          .select("id")
          .eq("venture_id", data.ventureId)
          .eq("user_id", userId)
          .eq("status", "active")
          .maybeSingle();
        if (!member) {
          throw new Error("You can only link a DOT venture where you are an active team member.");
        }
      }
    }

    // Check for existing active application to prevent duplicates and enforce review-lock immutability
    const { data: activeExisting, error: existingErr } = await db
      .from<DotBuildApplicationRow>("dot_build_applications")
      .select("*")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("applicant_user_id", userId)
      .neq("status", "withdrawn")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingErr && isMissingSchemaError(existingErr)) {
      throw new Error(
        "DOT BUILD 2027 operating database tables (migration 0013) are not yet applied to this environment.",
      );
    }

    const targetApplicationId = data.applicationId ?? activeExisting?.id;
    const feeRule = computeApplicationFeeRequirement(data.entryRoute, data.country);
    const nextStatus = data.submitNow
      ? feeRule.feeRequired
        ? "fee_pending"
        : "submitted"
      : "draft";

    const recordFields = {
      venture_id: data.ventureId ?? null,
      entry_route: data.entryRoute,
      venture_name: data.ventureName?.trim() || null,
      industry: data.industry.trim(),
      country: data.country.trim(),
      problem_statement: data.problemStatement.trim(),
      current_operational_process: data.currentOperationalProcess?.trim() || null,
      proposed_ai_solution: data.proposedAiSolution.trim(),
      target_impact_metrics: data.targetImpactMetrics?.trim() || null,
      business_model: data.businessModel?.trim() || null,
      technical_status: data.technicalStatus,
      team_members_json: data.teamMembers,
      open_roles_needed: data.openRolesNeeded,
      seeking_builders: data.seekingBuilders,
      evidence_links: data.evidenceLinks.filter(Boolean),
      fee_required: feeRule.feeRequired,
      status: nextStatus,
      submitted_at: data.submitNow ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    let saved: DotBuildApplicationRow;
    if (targetApplicationId) {
      const { data: existing, error: fetchErr } = await db
        .from<DotBuildApplicationRow>("dot_build_applications")
        .select("*")
        .eq("id", targetApplicationId)
        .maybeSingle();
      if (fetchErr) throw new Error(fetchErr.message ?? "Could not load application.");
      if (!existing || existing.applicant_user_id !== userId) {
        throw new Error("Application not found or not owned by caller.");
      }
      if (!canEditApplicationStatus(existing.status)) {
        throw new Error(
          `Application is locked while in '${existing.status}' status and cannot be modified.`,
        );
      }

      // If a verified payment already exists, block downgrading entry route / status
      const { data: existingPay } = await db
        .from<DotBuildPaymentRow>("dot_build_application_payments")
        .select("status")
        .eq("application_id", existing.id)
        .maybeSingle();
      if (
        existingPay &&
        !canMutatePaymentIntent(existingPay.status) &&
        data.entryRoute !== existing.entry_route
      ) {
        throw new Error("Cannot change entry route after application fee has been verified.");
      }

      const { data: updated, error: updErr } = await db
        .from<DotBuildApplicationRow>("dot_build_applications")
        .update(recordFields)
        .eq("id", targetApplicationId)
        .select("*")
        .single();
      if (updErr || !updated) throw new Error(updErr?.message ?? "Failed to update application.");
      saved = updated;
    } else {
      const { data: inserted, error: insErr } = await db
        .from<DotBuildApplicationRow>("dot_build_applications")
        .insert({
          cohort: DOT_BUILD_COHORT,
          application_code: generateApplicationCode(),
          applicant_user_id: userId,
          ...recordFields,
        })
        .select("*")
        .single();
      if (insErr || !inserted) {
        throw new Error(insErr?.message ?? "Failed to create application.");
      }
      saved = inserted;
    }

    await db.from("dot_build_builder_profiles").upsert(
      {
        cohort: DOT_BUILD_COHORT,
        user_id: userId,
        entry_route: data.entryRoute,
        target_industries: [data.industry.trim()],
        assigned_venture_id: data.ventureId ?? null,
        application_status: data.submitNow ? "submitted" : "draft",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "cohort,user_id" },
    );

    return { ok: true as const, application: saved, feeRule };
  });

/**
 * Records an official venture application fee payment intent ($200 USD or ₦300,000 NGN)
 * in `dot_build_application_payments` — strictly separate from DOT wallet credits and Ping.
 */
export const recordApplicationPaymentIntentFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => recordApplicationPaymentSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;

    const { data: app, error: appErr } = await db
      .from<DotBuildApplicationRow>("dot_build_applications")
      .select("id, applicant_user_id, entry_route, venture_id, fee_required")
      .eq("id", data.applicationId)
      .maybeSingle();

    if (appErr) throw new Error(appErr.message ?? "Could not load application.");
    if (!app || app.applicant_user_id !== userId) {
      throw new Error("Application not found.");
    }
    if (!app.fee_required || app.entry_route === "individual_builder") {
      throw new Error(
        "Individual builders joining the contributor-matching pool are not charged the per-venture application fee.",
      );
    }

    // Security guard: never allow overwriting a verified paid, waived, or refunded payment record
    const { data: existingPayment } = await db
      .from<DotBuildPaymentRow>("dot_build_application_payments")
      .select("id, status")
      .eq("application_id", app.id)
      .maybeSingle();
    if (existingPayment && !canMutatePaymentIntent(existingPayment.status)) {
      throw new Error(
        `Application payment is already finalized as '${existingPayment.status}' and cannot be overwritten.`,
      );
    }

    const amountMinor =
      data.currency === "NGN"
        ? DOT_BUILD_VENTURE_APPLICATION_FEE_NGN * 100
        : DOT_BUILD_VENTURE_APPLICATION_FEE_USD * 100;
    const amountDisplay =
      data.currency === "NGN"
        ? `₦${DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()}`
        : `$${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} USD`;

    const { data: saved, error: payErr } = await db
      .from<DotBuildPaymentRow>("dot_build_application_payments")
      .upsert(
        {
          cohort: DOT_BUILD_COHORT,
          application_id: app.id,
          venture_id: app.venture_id ?? null,
          payer_user_id: userId,
          currency: data.currency,
          amount_minor: amountMinor,
          amount_display: amountDisplay,
          payment_channel: data.paymentChannel,
          provider_reference: data.providerReference?.trim() || null,
          status: data.providerReference ? "pending" : "unpaid",
          notes: data.notes?.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "application_id" },
      )
      .select("*")
      .single();

    if (payErr || !saved) throw new Error(payErr?.message ?? "Could not save payment reference.");

    return { ok: true as const, payment: saved };
  });

/* =========================================================================
   3. MUTUAL-CONSENT TEAM MATCHING
   ========================================================================= */

export const listDotBuildMatchingFeedFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;

    const { data: myProfile, error: profErr } = await db
      .from<DotBuildBuilderProfileRow>("dot_build_builder_profiles")
      .select("*")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("user_id", userId)
      .maybeSingle();

    if (profErr && isMissingSchemaError(profErr)) {
      return {
        schemaReady: false,
        restricted: false,
        openVentures: [] as OpenVentureMatchItem[],
        availableBuilders: [] as AvailableBuilderMatchItem[],
      };
    }

    // Security gate: only active DOT BUILD 2027 participants (builder profile, application,
    // or waitlist record) or admins may inspect other applicants' & builders' matching records.
    if (!myProfile) {
      const [myAppRes, myWaitlistRes, adminRoleRes] = await Promise.all([
        db
          .from<{ id: string }>("dot_build_applications")
          .select("id")
          .eq("cohort", DOT_BUILD_COHORT)
          .eq("applicant_user_id", userId)
          .limit(1)
          .maybeSingle(),
        db
          .from<{ id: string }>("dot_build_waitlist")
          .select("id")
          .eq("cohort", DOT_BUILD_COHORT)
          .eq("user_id", userId)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .in("role", ["admin", "super_admin"]),
      ]);

      const isParticipantOrAdmin =
        Boolean(myAppRes.data?.id) ||
        Boolean(myWaitlistRes.data?.id) ||
        (adminRoleRes.data?.length ?? 0) > 0;

      if (!isParticipantOrAdmin) {
        return {
          schemaReady: true,
          restricted: true,
          openVentures: [] as OpenVentureMatchItem[],
          availableBuilders: [] as AvailableBuilderMatchItem[],
        };
      }
    }

    const [venturesRes, buildersRes] = await Promise.all([
      db
        .from<DotBuildApplicationRow[]>("dot_build_applications")
        .select(
          "id, application_code, applicant_user_id, venture_id, venture_name, industry, country, technical_status, open_roles_needed, problem_statement, status",
        )
        .eq("cohort", DOT_BUILD_COHORT)
        .eq("entry_route", "existing_venture")
        .eq("seeking_builders", true)
        .neq("applicant_user_id", userId)
        .in("status", ["submitted", "fee_pending", "under_review", "shortlisted", "admitted"])
        .order("updated_at", { ascending: false })
        .limit(40),
      db
        .from<DotBuildBuilderProfileRow[]>("dot_build_builder_profiles")
        .select(
          "id, user_id, primary_role, skills, target_industries, experience_level, availability_hours_per_week, bio_summary, admission_status",
        )
        .eq("cohort", DOT_BUILD_COHORT)
        .eq("entry_route", "individual_builder")
        .eq("matching_opt_in", true)
        .neq("user_id", userId)
        .is("assigned_venture_id", null)
        .order("updated_at", { ascending: false })
        .limit(40),
    ]);

    const builderSkills = myProfile?.skills ?? [];
    const builderIndustries = myProfile?.target_industries ?? [];
    const builderHours = myProfile?.availability_hours_per_week ?? 20;

    const ventureRows = venturesRes.data ?? [];
    const builderRows = buildersRes.data ?? [];

    const userIds = Array.from(
      new Set([
        ...ventureRows.map((v) => v.applicant_user_id),
        ...builderRows.map((b) => b.user_id),
      ]),
    );
    const nameMap = new Map<
      string,
      { name: string | null; dot_id: string | null; location: string | null }
    >();
    if (userIds.length > 0) {
      const { data: profiles } = await db
        .from<
          Array<{ id: string; name: string | null; dot_id: string | null; location: string | null }>
        >("profiles")
        .select("id, name, dot_id, location")
        .in("id", userIds);
      for (const p of profiles ?? []) {
        nameMap.set(p.id, { name: p.name, dot_id: p.dot_id, location: p.location });
      }
    }

    const openVentures: OpenVentureMatchItem[] = ventureRows
      .map((v) => {
        const match = computeBuilderVentureMatchScore({
          builderSkills,
          builderIndustries,
          builderHoursPerWeek: builderHours,
          ventureOpenRoles: v.open_roles_needed ?? [],
          ventureIndustry: v.industry,
        });
        const lead = nameMap.get(v.applicant_user_id);
        return {
          id: v.id,
          application_code: v.application_code,
          applicant_user_id: v.applicant_user_id,
          venture_id: v.venture_id,
          venture_name: v.venture_name,
          industry: v.industry,
          country: v.country,
          technical_status: v.technical_status,
          open_roles_needed: v.open_roles_needed ?? [],
          problem_statement: v.problem_statement,
          status: v.status,
          lead_name: lead?.name ?? "DOT Founder",
          lead_dot_id: lead?.dot_id ?? null,
          match_score: match.score,
          matched_skills: match.matchedSkills,
          industry_aligned: match.industryAligned,
        };
      })
      .sort((a, b) => b.match_score - a.match_score);

    const availableBuilders: AvailableBuilderMatchItem[] = builderRows.map((b) => {
      const p = nameMap.get(b.user_id);
      return {
        id: b.id,
        user_id: b.user_id,
        primary_role: b.primary_role,
        skills: b.skills ?? [],
        target_industries: b.target_industries ?? [],
        experience_level: b.experience_level,
        availability_hours_per_week: b.availability_hours_per_week,
        bio_summary: b.bio_summary,
        admission_status: b.admission_status,
        display_name: p?.name ?? "DOT Builder",
        dot_id: p?.dot_id ?? null,
        location: p?.location ?? null,
      };
    });

    return { schemaReady: true, restricted: false, openVentures, availableBuilders };
  });

export const proposeTeamMatchFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => proposeTeamMatchSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;

    const { data: app, error: appErr } = await db
      .from<DotBuildApplicationRow>("dot_build_applications")
      .select(
        "id, applicant_user_id, venture_id, entry_route, seeking_builders, status, industry, open_roles_needed",
      )
      .eq("id", data.applicationId)
      .maybeSingle();

    if (appErr || !app) throw new Error("Target venture application not found.");

    const isBuilderInitiating = userId === data.builderUserId;
    const isLeadInitiating = userId === app.applicant_user_id;
    if (!isBuilderInitiating && !isLeadInitiating) {
      throw new Error("Only the individual builder or venture team lead can initiate a match.");
    }

    // Security guard: verify target venture is open to matching when a builder initiates
    if (isBuilderInitiating) {
      const eligibleStatuses = [
        "submitted",
        "fee_pending",
        "under_review",
        "shortlisted",
        "admitted",
      ];
      if (
        app.entry_route !== "existing_venture" ||
        !app.seeking_builders ||
        !eligibleStatuses.includes(app.status)
      ) {
        throw new Error("This venture application is not currently open for builder matching.");
      }
    }

    const { data: builderProfile } = await db
      .from<DotBuildBuilderProfileRow>("dot_build_builder_profiles")
      .select("skills, target_industries, availability_hours_per_week, matching_opt_in")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("user_id", data.builderUserId)
      .maybeSingle();

    // Security guard: venture leads can only invite builders who explicitly opted into matching
    if (isLeadInitiating && (!builderProfile || !builderProfile.matching_opt_in)) {
      throw new Error("This builder has not opted into DOT BUILD 2027 team matching.");
    }

    const transition = resolveMatchConsentTransition({
      builderUserId: data.builderUserId,
      teamLeadUserId: app.applicant_user_id,
      actor: isBuilderInitiating ? "builder" : "venture_lead",
      decision: "accepted",
      currentBuilderConsent: "pending",
      currentLeadConsent: "pending",
      equityNoticeAcknowledged: data.equityNoticeAcknowledged,
    });
    if (!transition.ok) throw new Error(transition.error);

    // Guard against duplicate active match requests for the same pair
    const { data: duplicateMatch } = await db
      .from<DotBuildTeamMatchRow>("dot_build_team_match_requests")
      .select("id, status")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("application_id", app.id)
      .eq("builder_user_id", data.builderUserId)
      .in("status", ["pending", "builder_accepted", "lead_accepted", "matched"])
      .maybeSingle();
    if (duplicateMatch) {
      throw new Error(
        `An active team match request already exists for this pair (${duplicateMatch.status}).`,
      );
    }

    const matchScore = computeBuilderVentureMatchScore({
      builderSkills: builderProfile?.skills ?? [],
      builderIndustries: builderProfile?.target_industries ?? [],
      builderHoursPerWeek: builderProfile?.availability_hours_per_week ?? 20,
      ventureOpenRoles: app.open_roles_needed ?? [],
      ventureIndustry: app.industry,
    });

    const now = new Date().toISOString();
    const { data: inserted, error: insErr } = await db
      .from<DotBuildTeamMatchRow>("dot_build_team_match_requests")
      .insert({
        cohort: DOT_BUILD_COHORT,
        application_id: app.id,
        venture_id: app.venture_id ?? null,
        team_lead_user_id: app.applicant_user_id,
        builder_user_id: data.builderUserId,
        initiated_by: isBuilderInitiating ? "builder" : "venture_lead",
        proposed_role: data.proposedRole.trim(),
        matched_skills: matchScore.matchedSkills,
        match_score: matchScore.score,
        builder_consent: transition.builderConsent,
        builder_consented_at: isBuilderInitiating ? now : null,
        team_lead_consent: transition.teamLeadConsent,
        team_lead_consented_at: isLeadInitiating ? now : null,
        equity_notice_acknowledged: true,
        status: transition.status,
        message: data.message?.trim() || null,
      })
      .select("*")
      .single();

    if (insErr || !inserted) throw new Error(insErr?.message ?? "Could not create match request.");

    await writeAuditLog(db, {
      actorUserId: userId,
      action: "team_match_proposed",
      entityType: "dot_build_team_match_request",
      entityId: inserted.id,
      afterState: { status: inserted.status, proposed_role: inserted.proposed_role },
    });

    return { ok: true as const, match: inserted };
  });

export const respondToTeamMatchFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => respondTeamMatchSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;

    const { data: existing, error: fetchErr } = await db
      .from<DotBuildTeamMatchRow>("dot_build_team_match_requests")
      .select("*")
      .eq("id", data.matchId)
      .maybeSingle();

    if (fetchErr || !existing) throw new Error("Team match request not found.");

    const actor: "builder" | "venture_lead" | null =
      existing.builder_user_id === userId
        ? "builder"
        : existing.team_lead_user_id === userId
          ? "venture_lead"
          : null;

    if (!actor) {
      throw new Error("Forbidden: Only participating builder or team lead can respond.");
    }

    const transition = resolveMatchConsentTransition({
      builderUserId: existing.builder_user_id,
      teamLeadUserId: existing.team_lead_user_id,
      actor,
      decision: data.decision,
      currentBuilderConsent: existing.builder_consent as ConsentValue,
      currentLeadConsent: existing.team_lead_consent as ConsentValue,
      equityNoticeAcknowledged: data.equityNoticeAcknowledged,
    });
    if (!transition.ok) throw new Error(transition.error);

    const now = new Date().toISOString();
    const { data: updated, error: updErr } = await db
      .from<DotBuildTeamMatchRow>("dot_build_team_match_requests")
      .update({
        builder_consent: transition.builderConsent,
        builder_consented_at: actor === "builder" ? now : existing.builder_consented_at,
        team_lead_consent: transition.teamLeadConsent,
        team_lead_consented_at: actor === "venture_lead" ? now : existing.team_lead_consented_at,
        status: transition.status,
        matched_at: transition.status === "matched" ? now : null,
        decision_note: data.decisionNote?.trim() || null,
        updated_at: now,
      })
      .eq("id", existing.id)
      .select("*")
      .single();

    if (updErr || !updated) throw new Error(updErr?.message ?? "Could not update match request.");

    if (transition.status === "matched" && existing.venture_id) {
      await db
        .from("dot_build_builder_profiles")
        .update({
          assigned_venture_id: existing.venture_id,
          updated_at: now,
        })
        .eq("cohort", DOT_BUILD_COHORT)
        .eq("user_id", existing.builder_user_id);
    }

    await writeAuditLog(db, {
      actorUserId: userId,
      action: `team_match_${transition.status}`,
      entityType: "dot_build_team_match_request",
      entityId: existing.id,
      beforeState: { status: existing.status },
      afterState: { status: transition.status },
      reason: data.decisionNote?.trim() || null,
    });

    return { ok: true as const, match: updated };
  });

/* =========================================================================
   4. 90-DAY COHORT DELIVERABLES & PROGRESS REPORTS
   ========================================================================= */

export const upsertCohortDeliverableFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => upsertDeliverableSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    const { userId } = context;
    const now = new Date().toISOString();

    // Prevent IDOR: verify caller owns or is matched to any supplied applicationId / ventureId
    if (data.applicationId) {
      const [{ data: appRow }, { data: matchedRow }] = await Promise.all([
        db
          .from<{ id: string; applicant_user_id: string }>("dot_build_applications")
          .select("id, applicant_user_id")
          .eq("id", data.applicationId)
          .maybeSingle(),
        db
          .from<{ id: string }>("dot_build_team_match_requests")
          .select("id")
          .eq("application_id", data.applicationId)
          .eq("builder_user_id", userId)
          .eq("status", "matched")
          .maybeSingle(),
      ]);
      if (!appRow || (appRow.applicant_user_id !== userId && !matchedRow)) {
        throw new Error(
          "Forbidden: You are not authorized to link deliverables to this application.",
        );
      }
    }

    if (data.ventureId) {
      const [{ data: ventureRow }, { data: memberRow }] = await Promise.all([
        supabaseAdmin
          .from("ventures")
          .select("id, owner_id")
          .eq("id", data.ventureId)
          .maybeSingle(),
        supabaseAdmin
          .from("venture_members")
          .select("id")
          .eq("venture_id", data.ventureId)
          .eq("user_id", userId)
          .eq("status", "active")
          .maybeSingle(),
      ]);
      if (!ventureRow || (ventureRow.owner_id !== userId && !memberRow)) {
        throw new Error("Forbidden: You are not a member of the selected venture.");
      }
    }

    const payload = {
      application_id: data.applicationId ?? null,
      venture_id: data.ventureId ?? null,
      sprint_phase: data.sprintPhase,
      deliverable_type: data.deliverableType,
      title: data.title.trim(),
      description: data.description.trim(),
      evidence_url: data.evidenceUrl?.trim() || null,
      status: data.status,
      submitted_at: data.status === "submitted" ? now : null,
      updated_at: now,
    };

    if (data.id) {
      const { data: existing } = await db
        .from<{ id: string; builder_user_id: string }>("dot_build_cohort_deliverables")
        .select("id, builder_user_id")
        .eq("id", data.id)
        .maybeSingle();
      if (!existing || existing.builder_user_id !== userId) {
        throw new Error("Deliverable not found or not owned by caller.");
      }
      const { data: updated, error } = await db
        .from<DotBuildDeliverableRow>("dot_build_cohort_deliverables")
        .update(payload)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error || !updated) throw new Error(error?.message ?? "Could not update deliverable.");
      return { ok: true as const, deliverable: updated };
    }

    const { data: inserted, error } = await db
      .from<DotBuildDeliverableRow>("dot_build_cohort_deliverables")
      .insert({
        cohort: DOT_BUILD_COHORT,
        builder_user_id: userId,
        ...payload,
      })
      .select("*")
      .single();
    if (error || !inserted) {
      if (isMissingSchemaError(error)) {
        throw new Error(
          "DOT BUILD 2027 operating database tables (migration 0013) are not yet applied to this environment.",
        );
      }
      throw new Error(error?.message ?? "Could not create deliverable.");
    }
    return { ok: true as const, deliverable: inserted };
  });

/* =========================================================================
   5. ADMIN & EVALUATOR OPERATIONS (ROLE-PROTECTED + AUDITED)
   ========================================================================= */

export const getAdminDotBuildOverviewFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertAdmin(db, context.userId);

    const [
      waitlistRes,
      buildersRes,
      appsRes,
      paymentsRes,
      matchesRes,
      deliverablesRes,
      entitlementsRes,
      evalsRes,
      investmentsRes,
      packageRes,
      auditRes,
    ] = await Promise.all([
      db
        .from<DotBuildWaitlistRow[]>("dot_build_waitlist")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from<DotBuildBuilderProfileRow[]>("dot_build_builder_profiles")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("updated_at", { ascending: false })
        .limit(500),
      db
        .from<DotBuildApplicationRow[]>("dot_build_applications")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from<DotBuildPaymentRow[]>("dot_build_application_payments")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("updated_at", { ascending: false })
        .limit(500),
      db
        .from<DotBuildTeamMatchRow[]>("dot_build_team_match_requests")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("updated_at", { ascending: false })
        .limit(500),
      db
        .from<Array<{ id: string; sprint_phase: string; status: string; builder_user_id: string }>>(
          "dot_build_cohort_deliverables",
        )
        .select("id, sprint_phase, status, builder_user_id")
        .eq("cohort", DOT_BUILD_COHORT)
        .limit(1000),
      db
        .from<DotBuildEntitlementRow[]>("dot_build_resource_entitlements")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("updated_at", { ascending: false })
        .limit(1000),
      db
        .from<DotBuildEvaluationSummaryRow[]>("dot_build_evaluations")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from<DotBuildInvestmentRecordRow[]>("dot_build_investment_records")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("updated_at", { ascending: false })
        .limit(500),
      db
        .from<Parameters<typeof mergePackageConfigRows>[0]>("dot_build_package_config")
        .select("*")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("sort_order", { ascending: true }),
      db
        .from<DotBuildAuditLogRow[]>("dot_build_audit_log")
        .select("id, actor_user_id, action, entity_type, entity_id, reason, created_at")
        .eq("cohort", DOT_BUILD_COHORT)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    const schemaReady = !isMissingSchemaError(appsRes.error);
    const waitlist = !waitlistRes.error ? (waitlistRes.data ?? []) : [];
    const builders = !buildersRes.error ? (buildersRes.data ?? []) : [];
    const applications = !appsRes.error ? (appsRes.data ?? []) : [];
    const payments = !paymentsRes.error ? (paymentsRes.data ?? []) : [];
    const matches = !matchesRes.error ? (matchesRes.data ?? []) : [];
    const deliverables = !deliverablesRes.error ? (deliverablesRes.data ?? []) : [];
    const entitlements = !entitlementsRes.error ? (entitlementsRes.data ?? []) : [];
    const evaluations = !evalsRes.error ? (evalsRes.data ?? []) : [];
    const investments = !investmentsRes.error ? (investmentsRes.data ?? []) : [];
    const auditLog = !auditRes.error ? (auditRes.data ?? []) : [];
    const packageComponents =
      !packageRes.error && Array.isArray(packageRes.data) && packageRes.data.length > 0
        ? mergePackageConfigRows(packageRes.data)
        : DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS.map((c) => ({
            ...c,
            deliverables: [...c.deliverables],
          }));

    const industryMap = new Map<string, number>();
    for (const w of waitlist) {
      const key = w.industry || "Unspecified";
      industryMap.set(key, (industryMap.get(key) ?? 0) + 1);
    }
    const industryDistribution = Array.from(industryMap.entries())
      .map(([industry, count]) => ({ industry, count }))
      .sort((a, b) => b.count - a.count);

    const griotEntitlements = entitlements.filter((e) => e.resource_type === "griot_ai_premium");
    const googleAiProEntitlements = entitlements.filter((e) => e.resource_type === "google_ai_pro");

    return {
      schemaReady,
      metrics: {
        totalWaitlist: waitlist.length,
        waitlistExistingVenture: waitlist.filter(
          (w) => (w.entry_route ?? "existing_venture") === "existing_venture",
        ).length,
        waitlistIndividualBuilders: waitlist.filter((w) => w.entry_route === "individual_builder")
          .length,
        applicationsReceived: applications.length,
        applicationsUnderReview: applications.filter((a) =>
          ["submitted", "fee_pending", "under_review", "shortlisted"].includes(a.status),
        ).length,
        approvedApplicants: applications.filter((a) => a.status === "admitted").length,
        admittedBuilders: builders.filter((b) => b.admission_status === "admitted").length,
        teamMatchesCompleted: matches.filter((m) => m.status === "matched").length,
        teamMatchesPending: matches.filter((m) =>
          ["pending", "builder_accepted", "lead_accepted"].includes(m.status),
        ).length,
        deliverablesSubmitted: deliverables.filter((d) =>
          ["submitted", "reviewed", "approved"].includes(d.status),
        ).length,
        entitlementsTotal: entitlements.length,
        griotActivatedOrDelivered: griotEntitlements.filter((e) =>
          ["activated", "delivered"].includes(e.status),
        ).length,
        griotTotal: griotEntitlements.length,
        googleAiProActivatedOrDelivered: googleAiProEntitlements.filter((e) =>
          ["activated", "delivered"].includes(e.status),
        ).length,
        googleAiProTotal: googleAiProEntitlements.length,
        paymentsPaid: payments.filter((p) => p.status === "paid").length,
        paymentsPending: payments.filter((p) => ["unpaid", "pending"].includes(p.status)).length,
        evaluationsCount: evaluations.length,
        investmentPipelineCount: investments.length,
        investmentApprovedCount: investments.filter((i) => i.decision_status === "approved").length,
      },
      industryDistribution,
      waitlist,
      builders,
      applications,
      payments,
      matches,
      entitlements,
      evaluations,
      investments,
      auditLog,
      packageComponents,
      packageSummary: computePackageValuationSummary(packageComponents),
    };
  });

export const updateDotBuildPackageConfigFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => updatePackageComponentSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertAdmin(db, context.userId);

    const { data: before } = await db
      .from<Record<string, unknown>>("dot_build_package_config")
      .select("*")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("component_key", data.key)
      .maybeSingle();

    const baseComponent = DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS.find((c) => c.key === data.key)!;

    const { data: updated, error } = await db
      .from<{ id: string }>("dot_build_package_config")
      .upsert(
        {
          cohort: DOT_BUILD_COHORT,
          component_key: data.key,
          code: baseComponent.code,
          title: data.title,
          subtitle: data.subtitle,
          duration_label: data.durationLabel,
          stated_value_usd: data.valuationStatus === "approved" ? data.statedValueUsd : null,
          valuation_status: data.valuationStatus,
          benefit_type: data.benefitType,
          deliverables: data.deliverables,
          qualification_note: data.qualificationNote,
          sort_order: baseComponent.sortOrder,
          updated_by: context.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "cohort,component_key" },
      )
      .select("*")
      .single();

    if (error || !updated) throw new Error(error?.message ?? "Could not update package config.");

    await writeAuditLog(db, {
      actorUserId: context.userId,
      action: "package_config_updated",
      entityType: "dot_build_package_config",
      entityId: updated.id,
      beforeState: before,
      afterState: updated,
      reason: data.reason,
    });

    return { ok: true as const, component: updated };
  });

const updateWaitlistStatusInput = z.object({
  waitlistId: z.string().uuid(),
  status: z.enum(["waitlisted", "invited", "applied", "admitted", "declined"]),
  reason: z.string().trim().min(3).max(500),
});

export const updateDotBuildWaitlistStatusFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => updateWaitlistStatusInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertAdmin(db, context.userId);

    const { data: before } = await db
      .from<{ id: string; status: string; user_id: string | null }>("dot_build_waitlist")
      .select("id, status, user_id")
      .eq("id", data.waitlistId)
      .maybeSingle();
    if (!before) throw new Error("Waitlist entry not found.");

    const { data: updated, error } = await db
      .from<DotBuildWaitlistRow>("dot_build_waitlist")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.waitlistId)
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "Could not update waitlist status.");

    await writeAuditLog(db, {
      actorUserId: context.userId,
      action: "waitlist_status_changed",
      entityType: "dot_build_waitlist",
      entityId: data.waitlistId,
      beforeState: { status: before.status },
      afterState: { status: data.status },
      reason: data.reason,
    });

    return { ok: true as const, entry: updated };
  });

const reviewApplicationInput = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(["under_review", "shortlisted", "admitted", "waitlisted", "rejected"]),
  decisionNotes: z.string().trim().min(3).max(2000),
});

export const reviewDotBuildApplicationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => reviewApplicationInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertAdmin(db, context.userId);

    const { data: app, error: fetchErr } = await db
      .from<DotBuildApplicationRow>("dot_build_applications")
      .select("*")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (fetchErr || !app) throw new Error("Application not found.");

    const now = new Date().toISOString();
    const { data: updated, error: updErr } = await db
      .from<DotBuildApplicationRow>("dot_build_applications")
      .update({
        status: data.status,
        decided_at: ["admitted", "waitlisted", "rejected"].includes(data.status) ? now : null,
        decided_by: context.userId,
        decision_notes: data.decisionNotes,
        updated_at: now,
      })
      .eq("id", app.id)
      .select("*")
      .single();
    if (updErr || !updated) throw new Error(updErr?.message ?? "Could not update application.");

    if (data.status === "admitted") {
      await db.from("dot_build_builder_profiles").upsert(
        {
          cohort: DOT_BUILD_COHORT,
          user_id: app.applicant_user_id,
          entry_route: app.entry_route,
          target_industries: [app.industry],
          assigned_venture_id: app.venture_id ?? null,
          application_status: "decided",
          admission_status: "admitted",
          programme_status: "active_sprint_1",
          admitted_at: now,
          admitted_by: context.userId,
          updated_at: now,
        },
        { onConflict: "cohort,user_id" },
      );

      const defaultRows = (RESOURCE_TYPES as readonly DotBuildResourceType[])
        .filter((rt) => RESOURCE_CATALOG_META[rt].autoPromiseOnAdmission)
        .map((rt) => ({
          cohort: DOT_BUILD_COHORT,
          builder_user_id: app.applicant_user_id,
          venture_id: app.venture_id ?? null,
          resource_type: rt,
          benefit_type: RESOURCE_CATALOG_META[rt].benefitType,
          status: "promised",
          duration_label: RESOURCE_CATALOG_META[rt].defaultDuration,
          promised_at: now,
          managed_by: context.userId,
        }));

      await db
        .from("dot_build_resource_entitlements")
        .upsert(defaultRows, { onConflict: "cohort,builder_user_id,resource_type" });
    } else if (data.status === "rejected" || data.status === "waitlisted") {
      await db
        .from("dot_build_builder_profiles")
        .update({
          application_status: "decided",
          admission_status: data.status === "rejected" ? "declined" : "waitlisted",
          updated_at: now,
        })
        .eq("cohort", DOT_BUILD_COHORT)
        .eq("user_id", app.applicant_user_id);
    }

    await writeAuditLog(db, {
      actorUserId: context.userId,
      action: `application_${data.status}`,
      entityType: "dot_build_application",
      entityId: app.id,
      beforeState: { status: app.status },
      afterState: { status: data.status },
      reason: data.decisionNotes,
    });

    return { ok: true as const, application: updated };
  });

const adminPaymentUpdateInput = z.object({
  paymentId: z.string().uuid(),
  status: z.enum(["unpaid", "pending", "paid", "waived", "failed", "refunded"]),
  providerReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  reason: z.string().trim().min(3).max(500),
});

export const updateDotBuildPaymentStatusFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => adminPaymentUpdateInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertAdmin(db, context.userId);

    const { data: before } = await db
      .from<DotBuildPaymentRow & { verified_by?: string | null }>("dot_build_application_payments")
      .select("*")
      .eq("id", data.paymentId)
      .maybeSingle();
    if (!before) throw new Error("Application payment record not found.");

    const now = new Date().toISOString();
    const { data: updated, error } = await db
      .from<DotBuildPaymentRow>("dot_build_application_payments")
      .update({
        status: data.status,
        provider_reference: data.providerReference?.trim() || before.provider_reference,
        paid_at: data.status === "paid" ? now : before.paid_at,
        verified_by: ["paid", "waived"].includes(data.status) ? context.userId : before.verified_by,
        verified_at: ["paid", "waived"].includes(data.status) ? now : before.verified_at,
        notes: data.notes?.trim() || before.notes,
        updated_at: now,
      })
      .eq("id", data.paymentId)
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "Could not update payment status.");

    if (["paid", "waived"].includes(data.status)) {
      await db
        .from("dot_build_applications")
        .update({ status: "under_review", updated_at: now })
        .eq("id", before.application_id)
        .eq("status", "fee_pending");
    }

    await writeAuditLog(db, {
      actorUserId: context.userId,
      action: "application_payment_updated",
      entityType: "dot_build_application_payment",
      entityId: data.paymentId,
      beforeState: { status: before.status },
      afterState: { status: data.status },
      reason: data.reason,
    });

    return { ok: true as const, payment: updated };
  });

export const upsertDotBuildEntitlementFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => adminEntitlementSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertAdmin(db, context.userId);

    const { data: existing } = await db
      .from<DotBuildEntitlementRow>("dot_build_resource_entitlements")
      .select("*")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("builder_user_id", data.builderUserId)
      .eq("resource_type", data.resourceType)
      .maybeSingle();

    if (existing) {
      const check = validateEntitlementTransition(
        existing.status as EntitlementStatus,
        data.status,
      );
      if (!check.ok) throw new Error(check.error);
    }

    const now = new Date().toISOString();
    const meta = RESOURCE_CATALOG_META[data.resourceType];

    const { data: saved, error } = await db
      .from<DotBuildEntitlementRow>("dot_build_resource_entitlements")
      .upsert(
        {
          cohort: DOT_BUILD_COHORT,
          builder_user_id: data.builderUserId,
          venture_id: data.ventureId ?? existing?.venture_id ?? null,
          resource_type: data.resourceType,
          benefit_type: meta.benefitType,
          status: data.status,
          duration_label:
            data.durationLabel?.trim() || existing?.duration_label || meta.defaultDuration,
          promised_at: existing?.promised_at ?? now,
          allocated_at: data.status === "allocated" ? now : (existing?.allocated_at ?? null),
          activated_at: data.status === "activated" ? now : (existing?.activated_at ?? null),
          delivered_at: data.status === "delivered" ? now : (existing?.delivered_at ?? null),
          provider_reference:
            data.providerReference?.trim() || existing?.provider_reference || null,
          allocation_notes: data.allocationNotes?.trim() || existing?.allocation_notes || null,
          managed_by: context.userId,
          updated_at: now,
        },
        { onConflict: "cohort,builder_user_id,resource_type" },
      )
      .select("*")
      .single();

    if (error || !saved) throw new Error(error?.message ?? "Could not save entitlement.");

    await writeAuditLog(db, {
      actorUserId: context.userId,
      action: `entitlement_${data.status}`,
      entityType: "dot_build_resource_entitlement",
      entityId: saved.id,
      beforeState: existing ? { status: existing.status } : null,
      afterState: { resource_type: data.resourceType, status: data.status },
      reason: data.reason,
    });

    return { ok: true as const, entitlement: saved };
  });

export const submitDotBuildEvaluationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => submitEvaluationSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertReviewer(db, context.userId);

    const { data: app } = await db
      .from<{ id: string; venture_id: string | null }>("dot_build_applications")
      .select("id, venture_id")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (!app) throw new Error("Application not found.");

    const overallScore = computeEvaluationOverallScore({
      problemSignificanceScore: data.problemSignificanceScore,
      operationalImpactScore: data.operationalImpactScore,
      aiDepthScore: data.aiDepthScore,
      executionCapabilityScore: data.executionCapabilityScore,
      evidenceQualityScore: data.evidenceQualityScore,
      commercialViabilityScore: data.commercialViabilityScore,
    });

    const { data: inserted, error } = await db
      .from<DotBuildEvaluationSummaryRow>("dot_build_evaluations")
      .insert({
        cohort: DOT_BUILD_COHORT,
        application_id: app.id,
        venture_id: app.venture_id ?? null,
        reviewer_user_id: context.userId,
        evaluation_stage: data.evaluationStage,
        problem_significance_score: data.problemSignificanceScore,
        operational_impact_score: data.operationalImpactScore,
        ai_depth_score: data.aiDepthScore,
        execution_capability_score: data.executionCapabilityScore,
        evidence_quality_score: data.evidenceQualityScore,
        commercial_viability_score: data.commercialViabilityScore,
        overall_score: overallScore,
        recommendation: data.recommendation,
        feedback_summary: data.feedbackSummary.trim(),
        private_notes: data.privateNotes?.trim() || null,
      })
      .select("*")
      .single();

    if (error || !inserted) throw new Error(error?.message ?? "Could not record evaluation.");

    await writeAuditLog(db, {
      actorUserId: context.userId,
      action: "evaluation_submitted",
      entityType: "dot_build_evaluation",
      entityId: inserted.id,
      afterState: {
        stage: data.evaluationStage,
        overall_score: overallScore,
        recommendation: data.recommendation,
      },
    });

    return { ok: true as const, evaluation: inserted };
  });

export const upsertDotBuildInvestmentRecordFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => upsertInvestmentRecordSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = asDynamicDb(supabaseAdmin);
    await assertAdmin(db, context.userId);

    const { data: app } = await db
      .from<{ id: string; venture_id: string | null }>("dot_build_applications")
      .select("id, venture_id")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (!app) throw new Error("Application not found.");

    const { data: before } = await db
      .from<DotBuildInvestmentRecordRow>("dot_build_investment_records")
      .select("*")
      .eq("application_id", app.id)
      .maybeSingle();

    const now = new Date().toISOString();
    const { data: saved, error } = await db
      .from<DotBuildInvestmentRecordRow>("dot_build_investment_records")
      .upsert(
        {
          cohort: DOT_BUILD_COHORT,
          application_id: app.id,
          venture_id: app.venture_id ?? null,
          readiness_status: data.readinessStatus,
          dossier_url: data.dossierUrl?.trim() || null,
          reviewer_feedback: data.reviewerFeedback?.trim() || null,
          decision_status: data.decisionStatus,
          decision_date: data.decisionStatus !== "pending" ? now : null,
          decided_by: data.decisionStatus !== "pending" ? context.userId : null,
          agreement_status: data.agreementStatus,
          agreement_reference: data.agreementReference?.trim() || null,
          approved_amount_usd: data.approvedAmountUsd ?? null,
          disbursement_status: data.disbursementStatus,
          disbursed_amount_usd: data.disbursedAmountUsd ?? null,
          disbursement_notes: data.disbursementNotes?.trim() || null,
          updated_at: now,
        },
        { onConflict: "application_id" },
      )
      .select("*")
      .single();

    if (error || !saved) throw new Error(error?.message ?? "Could not save investment record.");

    await writeAuditLog(db, {
      actorUserId: context.userId,
      action: "investment_record_updated",
      entityType: "dot_build_investment_record",
      entityId: saved.id,
      beforeState: before,
      afterState: saved,
      reason: data.reason,
    });

    return { ok: true as const, record: saved };
  });
