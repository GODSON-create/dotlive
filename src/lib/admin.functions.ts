import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

const adminRole = z.enum(["admin", "super_admin"]);

const elevateInput = z.object({
  targetUserId: z.string().uuid(),
  newRole: adminRole.default("super_admin"),
  reason: z.string().trim().max(500).optional(),
});

const revokeInput = z.object({
  targetUserId: z.string().uuid(),
  role: adminRole.default("admin"),
  reason: z.string().trim().max(500).optional(),
});

/**
 * Elevate a user to an admin role. Runs as the authenticated caller; the
 * underlying SECURITY DEFINER function enforces that only super admins can
 * call it and blocks self-assignment.
 */
export const elevateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => elevateInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("elevate_user_to_admin", {
      _target_user_id: data.targetUserId,
      _new_role: data.newRole,
      _reason: data.reason ?? undefined,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Revoke an admin role from a user. Super admins only; cannot revoke self. */
export const revokeAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => revokeInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("revoke_admin_role", {
      _target_user_id: data.targetUserId,
      _role: data.role,
      _reason: data.reason ?? undefined,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * One-time bootstrap: the first authenticated active user can claim the Super Admin
 * role, but only while no super admin exists yet.
 */
export const claimSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = (context.claims as { email?: string })?.email;
    if (!email) throw new Error("No email on account");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: callerProfile, error: profErr } = await supabaseAdmin
      .from("profiles")
      .select("suspended")
      .eq("id", context.userId)
      .maybeSingle();
    if (profErr) throw new Error(profErr.message);
    if (callerProfile?.suspended) throw new Error("Suspended accounts cannot claim admin roles");

    const { count, error: countErr } = await supabaseAdmin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "super_admin");
    if (countErr) throw new Error(countErr.message);
    if ((count ?? 0) > 0) throw new Error("A super admin already exists");

    const { error } = await supabaseAdmin.rpc("bootstrap_super_admin", { _email: email });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const adminUpdateUserInput = z.object({
  targetUserId: z.string().uuid(),
  verified: z.boolean().optional(),
  suspended: z.boolean().optional(),
  roles: z
    .array(
      z.enum([
        "founder",
        "builder",
        "vendor",
        "community_leader",
        "investor",
        "capital_partner",
        "admin",
        "super_admin",
        "moderator",
      ]),
    )
    .optional(),
  reason: z.string().trim().max(500).optional(),
});

export const adminUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => adminUpdateUserInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const callerId = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Verify caller is an active (non-suspended) admin or super_admin
    const [{ data: callerProfile, error: callerProfErr }, { data: callerRolesRow }] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("suspended").eq("id", callerId).maybeSingle(),
        supabaseAdmin.from("user_roles").select("role").eq("user_id", callerId),
      ]);

    if (callerProfErr) throw new Error(callerProfErr.message);
    if (callerProfile?.suspended) {
      throw new Error("Suspended accounts cannot perform administrative actions");
    }

    const callerRoles = (callerRolesRow || []).map((r) => r.role);
    const isCallerAdmin = callerRoles.includes("admin") || callerRoles.includes("super_admin");
    const isCallerSuperAdmin = callerRoles.includes("super_admin");

    if (!isCallerAdmin) {
      throw new Error("Admins only");
    }

    // 2. Fetch target user's current profile & roles
    const { data: targetProfile, error: targetProfileErr } = await supabaseAdmin
      .from("profiles")
      .select("id, name, email, verified, suspended")
      .eq("id", data.targetUserId)
      .maybeSingle();

    if (targetProfileErr) throw new Error(targetProfileErr.message);
    if (!targetProfile) throw new Error("Target user profile not found");

    const { data: targetRolesRow, error: targetRolesErr } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.targetUserId);

    if (targetRolesErr) throw new Error(targetRolesErr.message);
    const targetRoles = (targetRolesRow || []).map((r) => r.role);
    const isTargetSuperAdmin = targetRoles.includes("super_admin");

    if (isTargetSuperAdmin && !isCallerSuperAdmin) {
      throw new Error("Only Super Admins can modify a Super Admin account");
    }

    if (data.targetUserId === callerId) {
      if (data.suspended === true) {
        throw new Error("You cannot suspend your own account");
      }
      if (data.roles !== undefined && isCallerSuperAdmin && !data.roles.includes("super_admin")) {
        throw new Error("You cannot remove your own Super Admin role");
      }
    }

    // 3. Prepare & apply profile updates
    const updates: { verified?: boolean; suspended?: boolean } = {};
    if (data.verified !== undefined) updates.verified = data.verified;
    if (data.suspended !== undefined) updates.suspended = data.suspended;

    const beforeValue = {
      verified: targetProfile.verified ?? false,
      suspended: targetProfile.suspended ?? false,
      roles: targetRoles,
    };

    if (Object.keys(updates).length > 0) {
      const { error: profileUpdateErr } = await supabaseAdmin
        .from("profiles")
        .update(updates)
        .eq("id", data.targetUserId);
      if (profileUpdateErr) throw new Error(profileUpdateErr.message);
    }

    // Apply role updates if provided
    let finalRoles = targetRoles;
    if (data.roles !== undefined) {
      const nextRoles = Array.from(new Set(data.roles));
      const isModifyingPrivilegedRoles =
        nextRoles.includes("admin") !== targetRoles.includes("admin") ||
        nextRoles.includes("super_admin") !== targetRoles.includes("super_admin") ||
        nextRoles.includes("moderator") !== targetRoles.includes("moderator");

      if (isModifyingPrivilegedRoles && !isCallerSuperAdmin) {
        throw new Error("Only Super Admins can grant or revoke administrative or moderator roles");
      }

      const toAdd = nextRoles.filter((r) => !targetRoles.includes(r));
      const toRemove = targetRoles.filter((r) => !nextRoles.includes(r));

      if (toAdd.length > 0) {
        const { error: insertRolesErr } = await supabaseAdmin
          .from("user_roles")
          .insert(toAdd.map((r) => ({ user_id: data.targetUserId, role: r })));
        if (insertRolesErr) throw new Error(insertRolesErr.message);
      }

      if (toRemove.length > 0) {
        const { error: deleteRolesErr } = await supabaseAdmin
          .from("user_roles")
          .delete()
          .eq("user_id", data.targetUserId)
          .in("role", toRemove);
        if (deleteRolesErr) throw new Error(deleteRolesErr.message);
      }

      finalRoles = nextRoles;

      // Mirror role diffs into role_audit_log using exact table schema columns
      const roleAuditRows = [
        ...toAdd.map((r) => ({
          assigned_by: callerId,
          target_user_id: data.targetUserId,
          previous_role: targetRoles.join(",") || null,
          new_role: r,
          action: "granted",
          reason: data.reason ?? "Admin user role update",
        })),
        ...toRemove.map((r) => ({
          assigned_by: callerId,
          target_user_id: data.targetUserId,
          previous_role: r,
          new_role: nextRoles.join(",") || "none",
          action: "revoked",
          reason: data.reason ?? "Admin user role update",
        })),
      ];
      if (roleAuditRows.length > 0) {
        const { error: roleAuditErr } = await supabaseAdmin
          .from("role_audit_log")
          .insert(roleAuditRows);
        if (roleAuditErr) throw new Error(roleAuditErr.message);
      }
    }

    const afterValue = {
      verified: data.verified ?? beforeValue.verified,
      suspended: data.suspended ?? beforeValue.suspended,
      roles: finalRoles,
    };

    // 4. Log to admin_audit_log
    const { error: auditErr } = await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: callerId,
      action: "admin_update_user",
      target_user_id: data.targetUserId,
      reason: data.reason ?? "Admin user profile update",
      before_value: JSON.stringify(beforeValue),
      after_value: JSON.stringify(afterValue),
    });

    if (auditErr) throw new Error(auditErr.message);

    return { ok: true };
  });

/**
 * Finance-admin read of server-held `wallet_settings` (direct client reads are revoked by migration 0006).
 */
export const getAdminWalletSettingsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: callerProfile }, { data: callerRolesRow }] = await Promise.all([
      supabaseAdmin.from("profiles").select("suspended").eq("id", context.userId).maybeSingle(),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", context.userId),
    ]);

    const roles = (callerRolesRow ?? []).map((r) => r.role);
    const isAdmin = roles.includes("admin") || roles.includes("super_admin");
    if (!isAdmin || callerProfile?.suspended) {
      throw new Error("Active finance admins only");
    }

    const { data, error } = await supabaseAdmin
      .from("wallet_settings")
      .select("key, value, updated_at")
      .order("key", { ascending: true });

    if (error) throw new Error(error.message);
    return { settings: data ?? [] };
  });
