import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  addVentureDocumentSchema,
  createVentureDraftSchema,
  evaluateVenturePermissions,
  filterVentureForAudience,
  isVentureEditableStatus,
  removeVentureMemberSchema,
  transitionVentureLifecycleSchema,
  updateVentureSchema,
  upsertVentureMemberSchema,
  upsertVentureMetricSchema,
  validateLifecycleTransition,
  type VentureAudience,
  type VentureDocumentRecord,
  type VentureLifecycleStatus,
  type VentureMemberRecord,
  type VentureMetricRecord,
  type VentureRecord,
} from "./ventures";

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

function isMissingTableError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.toLowerCase().includes("could not find the table"))
  );
}

export interface MyVentureListItem extends VentureRecord {
  my_role: string;
  can_edit: boolean;
  can_submit: boolean;
  can_manage_team: boolean;
}

export const listMyVentures = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({ context }): Promise<{ schemaReady: boolean; ventures: MyVentureListItem[] }> => {
      const { userId, supabase } = context;

      const { data: memberships, error: memErr } = await supabase
        .from("venture_members")
        .select("venture_id, role, can_edit, can_submit, can_manage_team, status")
        .eq("user_id", userId)
        .eq("status", "active");

      if (memErr) {
        if (isMissingTableError(memErr)) return { schemaReady: false, ventures: [] };
        throw new Error(memErr.message);
      }

      const memberMap = new Map((memberships ?? []).map((m) => [m.venture_id, m]));

      const { data: ownedRows, error: ownedErr } = await supabase
        .from("ventures")
        .select("*")
        .eq("owner_id", userId)
        .order("updated_at", { ascending: false });

      if (ownedErr) {
        if (isMissingTableError(ownedErr)) return { schemaReady: false, ventures: [] };
        throw new Error(ownedErr.message);
      }

      const memberIds = Array.from(memberMap.keys()).filter(
        (id) => !(ownedRows ?? []).some((v) => v.id === id),
      );

      let teamRows: VentureRecord[] = [];
      if (memberIds.length > 0) {
        const { data: extra, error: extraErr } = await supabase
          .from("ventures")
          .select("*")
          .in("id", memberIds)
          .order("updated_at", { ascending: false });
        if (extraErr) throw new Error(extraErr.message);
        teamRows = (extra ?? []) as unknown as VentureRecord[];
      }

      const combined = [...((ownedRows ?? []) as unknown as VentureRecord[]), ...teamRows];
      combined.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

      return {
        schemaReady: true,
        ventures: combined.map((v) => {
          const mem = memberMap.get(v.id);
          const isOwner = v.owner_id === userId;
          return {
            ...v,
            my_role: isOwner ? "owner" : (mem?.role ?? "viewer"),
            can_edit: isOwner || Boolean(mem?.can_edit),
            can_submit: isOwner || Boolean(mem?.can_submit),
            can_manage_team: isOwner || Boolean(mem?.can_manage_team),
          };
        }),
      };
    },
  );

export const createVentureDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => createVentureDraftSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    const { data: ventureId, error } = await supabase.rpc("create_venture_draft", {
      _name: data.name,
      _slug: data.slug,
      _sector: data.sector,
      _stage: data.stage,
      _country: data.country ?? undefined,
      _city: data.city ?? undefined,
      _tagline: data.tagline ?? undefined,
      _description: data.description ?? undefined,
      _business_model: data.business_model ?? undefined,
      _website_url: data.website_url ?? undefined,
      _logo_url: data.logo_url ?? undefined,
    });

    if (error) {
      if (error.code === "23505") {
        throw new Error("That venture slug is already taken. Choose a different slug.");
      }
      throw new Error(error.message);
    }

    return { ventureId: String(ventureId) };
  });

export const getMyVentureDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ ventureId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    const [{ data: venture, error: vErr }, { data: isAdminData }, { data: profileRow }] =
      await Promise.all([
        supabase.from("ventures").select("*").eq("id", data.ventureId).maybeSingle(),
        supabase.rpc("is_admin", { _user_id: userId }),
        supabase.from("profiles").select("suspended").eq("id", userId).maybeSingle(),
      ]);

    if (vErr) throw new Error(vErr.message);
    if (!venture) throw new Error("Venture not found or access denied.");

    const [{ data: memberRows }, { data: metrics }, { data: documents }, { data: auditLog }] =
      await Promise.all([
        supabase
          .from("venture_members")
          .select("*")
          .eq("venture_id", data.ventureId)
          .order("created_at", { ascending: true }),
        supabase
          .from("venture_metrics")
          .select("*")
          .eq("venture_id", data.ventureId)
          .order("created_at", { ascending: false }),
        supabase
          .from("venture_documents")
          .select("*")
          .eq("venture_id", data.ventureId)
          .order("created_at", { ascending: false }),
        supabase
          .from("venture_audit_log")
          .select("*")
          .eq("venture_id", data.ventureId)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

    const typedMembers = (memberRows ?? []) as unknown as (VentureMemberRecord & {
      id: string;
      created_at: string;
    })[];

    const permissions = evaluateVenturePermissions({
      ventureOwnerId: venture.owner_id,
      members: typedMembers,
      actorId: userId,
      isActorActive: !profileRow?.suspended,
      isActorAdmin: Boolean(isAdminData),
    });

    if (!permissions.isMember && !permissions.canReview) {
      throw new Error("Not authorized to manage this venture.");
    }

    // Hydrate member display names/DOT IDs cleanly via server admin lookup (strictly safe public profile fields)
    const memberUserIds = Array.from(new Set(typedMembers.map((m) => m.user_id)));
    const profileMap = new Map<
      string,
      { name: string | null; dot_id: string; avatar_url: string | null }
    >();
    if (memberUserIds.length > 0) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id, name, dot_id, avatar_url")
        .in("id", memberUserIds);
      for (const p of profs ?? []) {
        profileMap.set(p.id, { name: p.name, dot_id: p.dot_id, avatar_url: p.avatar_url });
      }
    }

    return {
      venture: venture as unknown as VentureRecord,
      permissions,
      members: typedMembers.map((m) => ({
        ...m,
        profile: profileMap.get(m.user_id) ?? null,
      })),
      metrics: (metrics ?? []) as unknown as VentureMetricRecord[],
      documents: (documents ?? []) as unknown as VentureDocumentRecord[],
      auditLog: (auditLog ?? []).map((row) => ({
        id: row.id,
        venture_id: row.venture_id,
        actor_id: row.actor_id,
        action: row.action,
        from_status: row.from_status,
        to_status: row.to_status,
        reason: row.reason,
        created_at: row.created_at,
      })),
    };
  });

export const updateVentureFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => updateVentureSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    const { data: existing, error: fetchErr } = await supabase
      .from("ventures")
      .select("id, owner_id, lifecycle_status")
      .eq("id", data.ventureId)
      .maybeSingle();

    if (fetchErr || !existing) throw new Error("Venture not found or access denied.");
    if (!isVentureEditableStatus(existing.lifecycle_status as VentureLifecycleStatus)) {
      throw new Error(
        `Ventures in "${existing.lifecycle_status}" status cannot be edited until reviewed or returned to draft.`,
      );
    }

    const { data: canEdit } = await supabase.rpc("can_edit_venture", {
      _venture_id: data.ventureId,
      _user_id: userId,
    });
    if (!canEdit) throw new Error("You do not have edit permission for this venture.");

    const updatePayload: Record<string, unknown> = {
      name: data.name,
      sector: data.sector,
      stage: data.stage,
      country: data.country ?? null,
      city: data.city ?? null,
      tagline: data.tagline ?? null,
      description: data.description ?? null,
      business_model: data.business_model ?? null,
      website_url: data.website_url ?? null,
      logo_url: data.logo_url ?? null,
    };

    if (data.visibility_config) {
      updatePayload.visibility_config = data.visibility_config;
    }
    if (data.public_contact) {
      updatePayload.public_contact = data.public_contact;
    }

    const { data: updated, error: updErr } = await supabase
      .from("ventures")
      .update(updatePayload as never)
      .eq("id", data.ventureId)
      .select("*")
      .single();

    if (updErr) throw new Error(updErr.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("venture_audit_log").insert({
      venture_id: data.ventureId,
      actor_id: userId,
      action: "venture.updated",
      diff: {
        fields: Object.keys(updatePayload),
      },
    });

    return { venture: updated as unknown as VentureRecord };
  });

export const upsertVentureMemberFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => upsertVentureMemberSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: memberId, error } = await supabase.rpc("upsert_venture_member", {
      _venture_id: data.ventureId,
      _target_dot_id: data.dotId,
      _role: data.role,
      _title: data.title ?? undefined,
      _can_edit: data.canEdit,
      _can_manage_team: data.canManageTeam,
      _can_submit: data.canSubmit,
    });
    if (error) throw new Error(error.message);
    return { memberId: String(memberId) };
  });

export const removeVentureMemberFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => removeVentureMemberSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.rpc("remove_venture_member", {
      _venture_id: data.ventureId,
      _target_user_id: data.targetUserId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const upsertVentureMetricFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => upsertVentureMetricSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    const [{ data: venture }, { data: isAdmin }] = await Promise.all([
      supabase
        .from("ventures")
        .select("id, lifecycle_status")
        .eq("id", data.ventureId)
        .maybeSingle(),
      supabase.rpc("is_admin", { _user_id: userId }),
    ]);

    if (!venture) throw new Error("Venture not found or access denied.");
    if (!isAdmin && !isVentureEditableStatus(venture.lifecycle_status as VentureLifecycleStatus)) {
      throw new Error(
        `Traction metrics cannot be modified while venture is in "${venture.lifecycle_status}" status.`,
      );
    }

    const { data: inserted, error } = await supabase
      .from("venture_metrics")
      .insert({
        venture_id: data.ventureId,
        period_label: data.periodLabel,
        customers_count: data.customersCount ?? null,
        monthly_revenue_usd: data.monthlyRevenueUsd ?? null,
        operating_metric_label: data.operatingMetricLabel ?? null,
        operating_metric_value: data.operatingMetricValue ?? null,
        traction_summary: data.tractionSummary ?? null,
        evidence_url: data.evidenceUrl ?? null,
        evidence_note: data.evidenceNote ?? null,
        visibility: data.visibility,
        created_by: userId,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return { metric: inserted as unknown as VentureMetricRecord };
  });

export const deleteVentureMetricFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ metricId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: metricRow } = await supabase
      .from("venture_metrics")
      .select("id, venture_id")
      .eq("id", data.metricId)
      .maybeSingle();
    if (!metricRow) throw new Error("Metric not found or access denied.");

    const [{ data: venture }, { data: isAdmin }] = await Promise.all([
      supabase
        .from("ventures")
        .select("id, lifecycle_status")
        .eq("id", metricRow.venture_id)
        .maybeSingle(),
      supabase.rpc("is_admin", { _user_id: userId }),
    ]);
    if (
      venture &&
      !isAdmin &&
      !isVentureEditableStatus(venture.lifecycle_status as VentureLifecycleStatus)
    ) {
      throw new Error(
        `Traction metrics cannot be deleted while venture is in "${venture.lifecycle_status}" status.`,
      );
    }

    const { error } = await supabase.from("venture_metrics").delete().eq("id", data.metricId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const addVentureDocumentFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => addVentureDocumentSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    const [{ data: venture }, { data: isAdmin }] = await Promise.all([
      supabase
        .from("ventures")
        .select("id, lifecycle_status")
        .eq("id", data.ventureId)
        .maybeSingle(),
      supabase.rpc("is_admin", { _user_id: userId }),
    ]);

    if (!venture) throw new Error("Venture not found or access denied.");
    if (!isAdmin && !isVentureEditableStatus(venture.lifecycle_status as VentureLifecycleStatus)) {
      throw new Error(
        `Documents cannot be added while venture is in "${venture.lifecycle_status}" status.`,
      );
    }

    const { data: inserted, error } = await supabase
      .from("venture_documents")
      .insert({
        venture_id: data.ventureId,
        doc_type: data.docType,
        title: data.title,
        external_url: data.externalUrl ?? null,
        storage_path: data.storagePath ?? null,
        mime_type: data.mimeType ?? null,
        size_bytes: data.sizeBytes ?? null,
        visibility: data.visibility,
        uploaded_by: userId,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return { document: inserted as unknown as VentureDocumentRecord };
  });

export const deleteVentureDocumentFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ documentId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: docRow } = await supabase
      .from("venture_documents")
      .select("id, venture_id")
      .eq("id", data.documentId)
      .maybeSingle();
    if (!docRow) throw new Error("Document not found or access denied.");

    const [{ data: venture }, { data: isAdmin }] = await Promise.all([
      supabase
        .from("ventures")
        .select("id, lifecycle_status")
        .eq("id", docRow.venture_id)
        .maybeSingle(),
      supabase.rpc("is_admin", { _user_id: userId }),
    ]);
    if (
      venture &&
      !isAdmin &&
      !isVentureEditableStatus(venture.lifecycle_status as VentureLifecycleStatus)
    ) {
      throw new Error(
        `Documents cannot be deleted while venture is in "${venture.lifecycle_status}" status.`,
      );
    }

    const { error } = await supabase.from("venture_documents").delete().eq("id", data.documentId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Generates a short-lived signed download URL for a stored venture document after
 * RLS-enforced verification that the signed-in caller can view the document row.
 */
export const getVentureDocumentSignedUrlFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ documentId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: doc, error } = await supabase
      .from("venture_documents")
      .select("id, storage_path, external_url")
      .eq("id", data.documentId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!doc) throw new Error("Document not found or access denied.");

    if (doc.external_url && !doc.storage_path) {
      return { url: doc.external_url };
    }
    if (!doc.storage_path) {
      throw new Error("This document has no attached file or external link.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bucket = doc.storage_path.startsWith("ventures/") ? "venture-documents" : "documents";
    const cleanPath = doc.storage_path.replace(/^storage:\/\/[^/]+\//, "");

    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(cleanPath, 300);

    if (signErr || !signed?.signedUrl) {
      throw new Error(signErr?.message ?? "Could not generate download link.");
    }

    return { url: signed.signedUrl };
  });

export const transitionVentureLifecycleFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => transitionVentureLifecycleSchema.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    // Pre-validate cleanly on server before calling transactional RPC
    const [{ data: venture }, { data: memberRows }, { data: isAdminData }, { data: profileRow }] =
      await Promise.all([
        supabase
          .from("ventures")
          .select("id, owner_id, lifecycle_status, description")
          .eq("id", data.ventureId)
          .maybeSingle(),
        supabase.from("venture_members").select("*").eq("venture_id", data.ventureId),
        supabase.rpc("is_admin", { _user_id: userId }),
        supabase.from("profiles").select("suspended").eq("id", userId).maybeSingle(),
      ]);

    if (!venture) throw new Error("Venture not found or access denied.");

    const permissions = evaluateVenturePermissions({
      ventureOwnerId: venture.owner_id,
      members: (memberRows ?? []) as unknown as VentureMemberRecord[],
      actorId: userId,
      isActorActive: !profileRow?.suspended,
      isActorAdmin: Boolean(isAdminData),
    });

    const check = validateLifecycleTransition({
      currentStatus: venture.lifecycle_status as VentureLifecycleStatus,
      targetStatus: data.toStatus,
      description: venture.description,
      feedback: data.feedback,
      permissions,
    });

    if (!check.ok) throw new Error(check.reason);

    const { data: updated, error } = await supabase.rpc("transition_venture_lifecycle", {
      _venture_id: data.ventureId,
      _to_status: data.toStatus,
      _feedback: data.feedback ?? undefined,
    });
    if (error) throw new Error(error.message);

    return { venture: updated as unknown as VentureRecord };
  });

export const listAdminVenturesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId, supabase } = context;
    const { data: isAdmin } = await supabase.rpc("is_admin", { _user_id: userId });
    if (!isAdmin) throw new Error("Not authorized");

    const { data, error } = await supabase
      .from("ventures")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingTableError(error))
        return { schemaReady: false, ventures: [] as VentureRecord[] };
      throw new Error(error.message);
    }

    return {
      schemaReady: true,
      ventures: (data ?? []) as unknown as VentureRecord[],
    };
  });

/**
 * Public / discovery venture read by slug.
 * Strictly enforces published-only status and audience-based visibility redaction:
 * - Unauthenticated / regular members receive `"public"` tier only
 * - Verified investors / capital partners / admins / venture members receive `"investor"` or `"member"` tier
 */
export const getPublicVentureBySlugFn = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) =>
    z.object({ slug: z.string().trim().min(1).max(120) }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getRequestHeader } = await import("@tanstack/react-start/server");

    const { data: venture, error } = await supabaseAdmin
      .from("ventures")
      .select("*")
      .eq("slug", data.slug.toLowerCase())
      .eq("lifecycle_status", "published")
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) return null;
      throw new Error(error.message);
    }
    if (!venture) return null;

    // Optional verified-caller audience upgrade (never trusts client-supplied role)
    let audience: VentureAudience = "public";
    const authHeader = getRequestHeader("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    if (token) {
      try {
        const { data: claimsRes } = await supabaseAdmin.auth.getClaims(token);
        const callerId = claimsRes?.claims?.sub;
        if (callerId) {
          if (callerId === venture.owner_id) {
            audience = "team_or_admin";
          } else {
            const [{ data: prof }, { data: roles }, { data: memberRow }] = await Promise.all([
              supabaseAdmin
                .from("profiles")
                .select("verified, suspended")
                .eq("id", callerId)
                .maybeSingle(),
              supabaseAdmin.from("user_roles").select("role").eq("user_id", callerId),
              supabaseAdmin
                .from("venture_members")
                .select("id")
                .eq("venture_id", venture.id)
                .eq("user_id", callerId)
                .eq("status", "active")
                .maybeSingle(),
            ]);
            const roleSet = new Set((roles ?? []).map((r) => r.role));
            if (memberRow || roleSet.has("admin") || roleSet.has("super_admin")) {
              audience = "team_or_admin";
            } else if (
              prof?.verified &&
              !prof?.suspended &&
              (roleSet.has("investor") || roleSet.has("capital_partner"))
            ) {
              audience = "verified_investor";
            }
          }
        }
      } catch {
        audience = "public";
      }
    }

    const [{ data: metrics }, { data: documents }, { data: members }, { data: ownerProf }] =
      await Promise.all([
        supabaseAdmin
          .from("venture_metrics")
          .select("*")
          .eq("venture_id", venture.id)
          .order("created_at", { ascending: false }),
        supabaseAdmin
          .from("venture_documents")
          .select("*")
          .eq("venture_id", venture.id)
          .order("created_at", { ascending: false }),
        supabaseAdmin
          .from("venture_members")
          .select("user_id, role, title, status")
          .eq("venture_id", venture.id)
          .eq("status", "active"),
        supabaseAdmin
          .from("profiles")
          .select("name, dot_id, avatar_url, verified")
          .eq("id", venture.owner_id)
          .maybeSingle(),
      ]);

    const filtered = filterVentureForAudience({
      venture: venture as unknown as VentureRecord,
      metrics: (metrics ?? []) as unknown as VentureMetricRecord[],
      documents: (documents ?? []) as unknown as VentureDocumentRecord[],
      members: members ?? [],
      audience,
    });

    // Hydrate display names for authorized visible team members
    let hydratedMembers: Array<{
      user_id: string;
      role: string;
      title: string | null;
      status: string;
      name: string | null;
      dot_id: string | null;
    }> = [];
    if (filtered.members.length > 0) {
      const memberIds = filtered.members.map((m) => m.user_id);
      const { data: mProfs } = await supabaseAdmin
        .from("profiles")
        .select("id, name, dot_id")
        .in("id", memberIds);
      const profMap = new Map((mProfs ?? []).map((p) => [p.id, p]));
      hydratedMembers = filtered.members.map((m) => {
        const p = profMap.get(m.user_id);
        return {
          user_id: m.user_id,
          role: m.role,
          title: m.title ?? null,
          status: m.status,
          name: p?.name ?? null,
          dot_id: p?.dot_id ?? null,
        };
      });
    }

    return {
      ...filtered,
      members: hydratedMembers,
      audience,
      owner: ownerProf ?? null,
    };
  });

/**
 * Generates a short-lived signed download URL for a document on a published venture profile,
 * enforcing audience visibility tiers for anonymous, verified-investor, and team/admin callers.
 */
export const getPublicVentureDocumentSignedUrlFn = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ documentId: z.string().uuid() }).parse(unwrapPayload(data)),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { canAudienceSeeTier, parseVisibilityConfig } = await import("@/lib/ventures");

    const { data: doc, error } = await supabaseAdmin
      .from("venture_documents")
      .select("id, venture_id, visibility, storage_path, external_url")
      .eq("id", data.documentId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!doc) throw new Error("Document not found.");

    const { data: venture } = await supabaseAdmin
      .from("ventures")
      .select("id, owner_id, lifecycle_status, visibility_config")
      .eq("id", doc.venture_id)
      .maybeSingle();

    if (!venture || venture.lifecycle_status !== "published") {
      throw new Error("Document is not accessible.");
    }

    let audience: VentureAudience = "public";
    const authHeader = getRequestHeader("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    if (token) {
      try {
        const { data: claimsRes } = await supabaseAdmin.auth.getClaims(token);
        const callerId = claimsRes?.claims?.sub;
        if (callerId) {
          if (callerId === venture.owner_id) {
            audience = "team_or_admin";
          } else {
            const [{ data: prof }, { data: roles }, { data: memberRow }] = await Promise.all([
              supabaseAdmin
                .from("profiles")
                .select("verified, suspended")
                .eq("id", callerId)
                .maybeSingle(),
              supabaseAdmin.from("user_roles").select("role").eq("user_id", callerId),
              supabaseAdmin
                .from("venture_members")
                .select("id")
                .eq("venture_id", venture.id)
                .eq("user_id", callerId)
                .eq("status", "active")
                .maybeSingle(),
            ]);
            const roleSet = new Set((roles ?? []).map((r) => r.role));
            if (memberRow || roleSet.has("admin") || roleSet.has("super_admin")) {
              audience = "team_or_admin";
            } else if (
              prof?.verified &&
              !prof?.suspended &&
              (roleSet.has("investor") || roleSet.has("capital_partner"))
            ) {
              audience = "verified_investor";
            }
          }
        }
      } catch {
        audience = "public";
      }
    }

    const vis = parseVisibilityConfig(venture.visibility_config);
    const allowed =
      canAudienceSeeTier(vis.documents, audience) &&
      canAudienceSeeTier(doc.visibility as "public" | "investor" | "private", audience);

    if (!allowed) {
      throw new Error("Sign in with an authorized account to access this document.");
    }

    if (doc.external_url && !doc.storage_path) {
      return { url: doc.external_url };
    }
    if (!doc.storage_path) {
      throw new Error("This document has no attached file.");
    }

    const bucket = doc.storage_path.startsWith("ventures/") ? "venture-documents" : "documents";
    const cleanPath = doc.storage_path.replace(/^storage:\/\/[^/]+\//, "");
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(cleanPath, 300);

    if (signErr || !signed?.signedUrl) {
      throw new Error(signErr?.message ?? "Could not generate download link.");
    }
    return { url: signed.signedUrl };
  });

export const listPublishedVenturesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("ventures")
      .select(
        "id, slug, name, logo_url, tagline, sector, country, city, stage, business_model, lifecycle_status, published_at, owner_id",
      )
      .eq("lifecycle_status", "published")
      .order("published_at", { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingTableError(error)) return { schemaReady: false, ventures: [] };
      throw new Error(error.message);
    }

    return { schemaReady: true, ventures: data ?? [] };
  });
