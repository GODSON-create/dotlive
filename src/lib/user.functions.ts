import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PROTECTED_ROLES, SELF_ASSIGNABLE_ROLES, type AppRole } from "./constants";

const updateRolesInput = z.object({
  roles: z.array(z.string()).max(10),
});

/**
 * Pure helper to compute updated roles while enforcing SEC-01:
 * - Only SELF_ASSIGNABLE_ROLES can be self-added or self-removed.
 * - Protected roles (investor, capital_partner, moderator, admin, super_admin)
 *   are preserved from existing DB grants and can never be self-assigned.
 */
export function resolveSelfAssignableRoleUpdate(
  currentRoles: AppRole[],
  requestedInput: string[],
): { ok: true; selfAssignable: AppRole[]; finalRoles: AppRole[] } | { ok: false; error: string } {
  const uniqueRequested = Array.from(new Set(requestedInput));
  const attemptedProtected = uniqueRequested.filter((r) =>
    PROTECTED_ROLES.includes(r as AppRole),
  );
  if (attemptedProtected.length > 0) {
    return {
      ok: false,
      error: "Investor, Capital Partner, and Admin roles require verification and approval.",
    };
  }

  const selfAssignable = uniqueRequested.filter((r): r is AppRole =>
    SELF_ASSIGNABLE_ROLES.includes(r as AppRole),
  );
  const preservedProtected = currentRoles.filter((r) => PROTECTED_ROLES.includes(r));

  if (selfAssignable.length === 0 && preservedProtected.length === 0) {
    return { ok: false, error: "Select at least one workspace role." };
  }

  const finalRoles = Array.from(new Set([...selfAssignable, ...preservedProtected]));
  return { ok: true, selfAssignable, finalRoles };
}

export const updateUserRoles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => {
    const payload =
      data && typeof data === "object" && "data" in data
        ? (data as { data: unknown }).data
        : data;
    return updateRolesInput.parse(payload);
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Fetch current roles to preserve protected roles (admin, super_admin, moderator, investor, capital_partner)
    const { data: currentRows, error: fetchErr } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (fetchErr) throw fetchErr;

    const currentRoles = (currentRows || []).map((r) => r.role as AppRole);
    const resolution = resolveSelfAssignableRoleUpdate(currentRoles, data.roles);
    if (!resolution.ok) {
      throw new Error(resolution.error);
    }

    // 2. Replace ONLY self-assignable role rows; protected grants remain untouched
    const { error: deleteErr } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .in("role", SELF_ASSIGNABLE_ROLES);

    if (deleteErr) throw deleteErr;

    if (resolution.selfAssignable.length > 0) {
      const inserts = resolution.selfAssignable.map((role) => ({
        user_id: userId,
        role,
      }));
      const { error: insertErr } = await supabaseAdmin.from("user_roles").insert(inserts);
      if (insertErr) throw insertErr;
    }

    // 3. Ensure active_role remains valid
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("active_role")
      .eq("id", userId)
      .maybeSingle();

    const previousActive = profile?.active_role as AppRole | null;
    if (!previousActive || !resolution.finalRoles.includes(previousActive)) {
      await supabaseAdmin
        .from("profiles")
        .update({ active_role: resolution.finalRoles[0] })
        .eq("id", userId);
    }

    return { success: true, roles: resolution.finalRoles };
  });
