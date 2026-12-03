import { createServerFn } from "@tanstack/react-start";
import {
  DOT_BUILD_COHORT,
  dotBuildWaitlistSchema,
  generateDotBuildReferenceCode,
} from "./dot-build-waitlist";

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
 * Public server handler for DOT BUILD 2027 free waitlist registration.
 * - Strictly validates builder & venture details via Zod
 * - Binds verified `user_id` if the builder is currently signed into DOT
 * - Upserts into `public.dot_build_waitlist` (migration 0012)
 * - Always records an analytics/audit event in `public.pxxl_analytics` so zero
 *   waitlist registrations are lost even before migration 0012 is applied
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

      const updateRes = await (supabaseAdmin as any)
        .from("dot_build_waitlist")
        .update({
          user_id: callerUserId ?? existingRes.data.user_id ?? null,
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
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingRes.data.id);

      if (!updateRes.error) {
        storedInWaitlistTable = true;
      }
    } else if (!isMissingTableError(existingRes.error)) {
      const insertRes = await (supabaseAdmin as any)
        .from("dot_build_waitlist")
        .insert({
          cohort: DOT_BUILD_COHORT,
          reference_code: finalReferenceCode,
          user_id: callerUserId,
          full_name: data.fullName.trim(),
          email: normalizedEmail,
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
        })
        .select("reference_code")
        .maybeSingle();

      if (!insertRes.error) {
        storedInWaitlistTable = true;
        if (insertRes.data?.reference_code) {
          finalReferenceCode = insertRes.data.reference_code;
        }
      } else if (!isMissingTableError(insertRes.error)) {
        throw new Error("Unable to save your waitlist registration right now. Please try again.");
      }
    }

    // 2. Durable funnel & pre-migration backup record in `pxxl_analytics` (live since 0000)
    const { error: analyticsErr } = await supabaseAdmin.from("pxxl_analytics").insert({
      user_id: callerUserId,
      event_name: alreadyRegistered
        ? "dot_build_2027_waitlist_updated"
        : "dot_build_2027_waitlist_joined",
      metadata: {
        cohort: DOT_BUILD_COHORT,
        reference_code: finalReferenceCode,
        stored_in_waitlist_table: storedInWaitlistTable,
        full_name: data.fullName.trim(),
        email: normalizedEmail,
        phone_or_whatsapp: data.phoneOrWhatsapp?.trim() || null,
        country: data.country.trim(),
        city: data.city?.trim() || null,
        builder_role: data.builderRole,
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
    };
  });
