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

interface PostgrestErrorLike {
  code?: string;
  message?: string;
}

interface DynamicTableClient {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        col: string,
        val: unknown,
      ) => {
        order: (
          col: string,
          opts: { ascending: boolean },
        ) => Promise<{ data: unknown[] | null; error: PostgrestErrorLike | null }>;
        eq: (
          col: string,
          val: unknown,
        ) => {
          maybeSingle: () => Promise<{
            data: { id: string; reference_code: string | null; user_id: string | null } | null;
            error: PostgrestErrorLike | null;
          }>;
        };
      };
    };
    update: (values: Record<string, unknown>) => {
      eq: (col: string, val: unknown) => Promise<{ error: PostgrestErrorLike | null }>;
    };
    insert: (values: Record<string, unknown>) => {
      select: (col: string) => {
        maybeSingle: () => Promise<{
          data: { reference_code: string | null } | null;
          error: PostgrestErrorLike | null;
        }>;
      };
    };
  };
}

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

function isMissingSchemaError(err: PostgrestErrorLike | null): boolean {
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
      if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as DynamicTableClient;
        const { data, error } = await db
          .from("dot_build_package_config")
          .select(
            "component_key, title, subtitle, duration_label, stated_value_usd, valuation_status, benefit_type, deliverables, qualification_note, sort_order, updated_at",
          )
          .eq("cohort", DOT_BUILD_COHORT)
          .order("sort_order", { ascending: true });

        if (!error && Array.isArray(data) && data.length > 0) {
          const components = mergePackageConfigRows(
            data as Parameters<typeof mergePackageConfigRows>[0],
          );
          return {
            source: "database",
            components,
            summary: computePackageValuationSummary(components),
          };
        }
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

    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error("[DOT BUILD Waitlist] Server Supabase admin credentials are not configured.");
      throw new Error(
        "Waitlist registration is temporarily unavailable while programme infrastructure finishes provisioning. Please try again shortly.",
      );
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const db = supabaseAdmin as unknown as DynamicTableClient;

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

    const existingRes = await db
      .from("dot_build_waitlist")
      .select("id, reference_code, user_id")
      .eq("cohort", DOT_BUILD_COHORT)
      .eq("email_normalized", normalizedEmail)
      .maybeSingle();

    if (!existingRes.error && existingRes.data) {
      alreadyRegistered = true;
      finalReferenceCode = existingRes.data.reference_code || referenceCode;

      let updateRes = await db
        .from("dot_build_waitlist")
        .update({
          user_id: callerUserId ?? existingRes.data.user_id ?? null,
          ...extendedPayload,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingRes.data.id);

      if (updateRes.error && isMissingSchemaError(updateRes.error)) {
        updateRes = await db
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
      let insertRes = await db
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
        insertRes = await db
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
