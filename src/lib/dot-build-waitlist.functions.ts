import { createServerFn } from "@tanstack/react-start";
import {
  DOT_BUILD_COHORT,
  dotBuildWaitlistSchema,
  generateDotBuildReferenceCode,
} from "./dot-build-waitlist";
import {
  DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS,
  computePackageValuationSummary,
  mergePackageConfigRows,
  type DotBuildPackageComponent,
  type PackageValuationSummary,
} from "./dot-build-package";

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

function isMissingSchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "42703" ||
    err.code === "PGRST204" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("Could not find the table")) ||
    Boolean(err.message?.includes("Could not find the")) ||
    Boolean(err.message?.includes("does not exist"))
  );
}

/**
 * Public read-only loader for the configurable DOT BUILD 2027 $100,000 Builder Development Package.
 * Reads live admin-configured values from `public.dot_build_package_config` when available,
 * and falls back cleanly to the canonical baseline before migration 0013 is applied.
 */
export const getDotBuildPackageConfigFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    source: "database" | "default_baseline";
    components: DotBuildPackageComponent[];
    summary: PackageValuationSummary;
  }> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await (supabaseAdmin as any)
        .from("dot_build_package_config")
        .select(
          "component_key, title, subtitle, duration_label, stated_value_usd, valuation_status, benefit_type, deliverables, qualification_note, sort_order, updated_at",
        )
        .eq("cohort", DOT_BUILD_COHORT)
        .order("sort_order", { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        const components = mergePackageConfigRows(data);
        return {
          source: "database",
          components,
          summary: computePackageValuationSummary(components),
        };
      }
    } catch {
      // Fallback when server admin env or migration 0013 is not yet provisioned
    }

    const components = DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS.map((c) => ({
      ...c,
      deliverables: [...c.deliverables],
    }));
    return {
      source: "default_baseline",
      components,
      summary: computePackageValuationSummary(components),
    };
  },
);

/**
 * Public server handler for DOT BUILD 2027 free waitlist registration.
 * Supports Route A (existing_venture) and Route B (individual_builder).
 * - Strictly validates builder & venture details via Zod
 * - Binds verified `user_id` if the builder is currently signed into DOT
 * - Upserts into `public.dot_build_waitlist` (handles both 0012 and extended 0013 schemas)
 * - Always records an analytics/audit event in `public.pxxl_analytics` so zero
 *   waitlist registrations are lost even before migrations are applied
 */
export const joinDotBuildWaitlistFn = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => dotBuildWaitlistSchema.parse(unwrapPayload(data)))
  .handler(async ({ data }) => {
    const referenceCode = generateDotBuildReferenceCode();

    // Silent honeypot drop for automated spam bots
    if (data.companyFaxTrap && data.companyFaxTrap.trim().length > 0) {
      return {
        ok: true as const,
        referenceCode,
        alreadyRegistered: false,
        entryRoute: data.entryRoute,
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getRequestHeader } = await import("@tanstack/react-start/server");

    // Optional verified caller binding (never trusts client-supplied user IDs)
    let callerUserId: string | null = null;
    const authHeader = getRequestHeader("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    if (token) {
      try {
        const { data: claimsRes } = await supabaseAdmin.auth.getClaims(token);
        if (claimsRes?.claims?.sub) {
          callerUserId = claimsRes.claims.sub;
        }
      } catch {
        callerUserId = null;
      }
    }

    const normalizedEmail = data.email.trim().toLowerCase();
    let finalReferenceCode = referenceCode;
    let alreadyRegistered = false;
    let storedInWaitlistTable = false;

    const basePayload = {
      full_name: data.fullName.trim(),
      phone_or_whatsapp: data.phoneOrWhatsapp?.trim() || null,
      country: data.country.trim(),
      city: data.city?.trim() || null,
      builder_role: data.builderRole,
      venture_name: data.ventureName?.trim() || null,
      industry: data.industry.trim(),
      venture_stage: data.ventureStage,
      problem_and_solution: data.problemAndSolution.trim(),
      resource_priorities: data.resourcePriorities,
      website_or_link: data.websiteOrLink?.trim() || null,
      acknowledged_terms: true,
    };

    const extendedPayload = {
      ...basePayload,
      entry_route: data.entryRoute,
      skills: data.skills ?? [],
      experience_level: data.experienceLevel ?? null,
      weekly_availability_hours: data.weeklyAvailabilityHours ?? null,
      team_size: data.teamSize ?? null,
      team_roles_summary: data.teamRolesSummary?.trim() || null,
    };

    // 1. Check if builder already joined the DOT BUILD 2027 waitlist
    const existingRes = await (supabaseAdmin as any)
      .from("dot_build_waitlist")
      .select("id, reference_code, user_id")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("email_normalized", normalizedEmail)
      .maybeSingle();

    if (!existingRes.error && existingRes.data) {
      alreadyRegistered = true;
      finalReferenceCode = existingRes.data.reference_code || referenceCode;

      let updateRes = await (supabaseAdmin as any)
        .from("dot_build_waitlist")
        .update({
          user_id: callerUserId ?? existingRes.data.user_id ?? null,
          ...extendedPayload,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingRes.data.id);

      // Graceful fallback if 0013 columns are not yet applied on the target DB
      if (updateRes.error && isMissingSchemaError(updateRes.error)) {
        updateRes = await (supabaseAdmin as any)
          .from("dot_build_waitlist")
          .update({
            user_id: callerUserId ?? existingRes.data.user_id ?? null,
            ...basePayload,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingRes.data.id);
      }

      if (!updateRes.error) {
        storedInWaitlistTable = true;
      }
    } else if (!isMissingSchemaError(existingRes.error)) {
      let insertRes = await (supabaseAdmin as any)
        .from("dot_build_waitlist")
        .insert({
          cohort: DOT_BUILD_COHORT,
          reference_code: finalReferenceCode,
          user_id: callerUserId,
          email: normalizedEmail,
          ...extendedPayload,
        })
        .select("reference_code")
        .maybeSingle();

      if (insertRes.error && isMissingSchemaError(insertRes.error)) {
        insertRes = await (supabaseAdmin as any)
          .from("dot_build_waitlist")
          .insert({
            cohort: DOT_BUILD_COHORT,
            reference_code: finalReferenceCode,
            user_id: callerUserId,
            email: normalizedEmail,
            ...basePayload,
          })
          .select("reference_code")
          .maybeSingle();
      }

      if (!insertRes.error) {
        storedInWaitlistTable = true;
        if (insertRes.data?.reference_code) {
          finalReferenceCode = insertRes.data.reference_code;
        }
      } else if (!isMissingSchemaError(insertRes.error)) {
        throw new Error("Unable to save your waitlist registration right now. Please try again.");
      }
    }

    // 2. Durable funnel & pre-migration backup record in `pxxl_analytics`
    const { error: analyticsErr } = await supabaseAdmin.from("pxxl_analytics").insert({
      user_id: callerUserId,
      event_name: alreadyRegistered
        ? "dot_build_2027_waitlist_updated"
        : "dot_build_2027_waitlist_joined",
      metadata: {
        cohort: DOT_BUILD_COHORT,
        reference_code: finalReferenceCode,
        entry_route: data.entryRoute,
        stored_in_waitlist_table: storedInWaitlistTable,
        full_name: data.fullName.trim(),
        email: normalizedEmail,
        phone_or_whatsapp: data.phoneOrWhatsapp?.trim() || null,
        country: data.country.trim(),
        city: data.city?.trim() || null,
        builder_role: data.builderRole,
        skills: data.skills ?? [],
        experience_level: data.experienceLevel ?? null,
        weekly_availability_hours: data.weeklyAvailabilityHours ?? null,
        team_size: data.teamSize ?? null,
        team_roles_summary: data.teamRolesSummary?.trim() || null,
        venture_name: data.ventureName?.trim() || null,
        industry: data.industry.trim(),
        venture_stage: data.ventureStage,
        problem_and_solution: data.problemAndSolution.trim().slice(0, 1000),
        resource_priorities: data.resourcePriorities,
        website_or_link: data.websiteOrLink?.trim() || null,
        acknowledged_terms: true,
      },
    });

    if (!storedInWaitlistTable && analyticsErr) {
      throw new Error("Could not record waitlist submission. Please try again in a moment.");
    }

    return {
      ok: true as const,
      referenceCode: finalReferenceCode,
      alreadyRegistered,
      entryRoute: data.entryRoute,
    };
  });
