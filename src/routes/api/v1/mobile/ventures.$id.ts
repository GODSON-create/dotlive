import { createFileRoute } from "@tanstack/react-router";
import type { Database } from "@/integrations/supabase/types";
import {
  DOT_MOBILE_API_VERSION,
  mobileAttachDocumentSchema,
  mobileUpdateVentureSchema,
  type MobileVentureDetailResponse,
} from "@/lib/mobile/contracts";
import { isVentureEditableStatus, type VentureLifecycleStatus } from "@/lib/ventures";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET   /api/v1/mobile/ventures/:id — Canonical venture workspace detail (members, docs, metrics).
 * PATCH /api/v1/mobile/ventures/:id — Update editable venture fields or submit draft for review.
 * POST  /api/v1/mobile/ventures/:id — Attach an uploaded document/media record to the venture.
 */
export const Route = createFileRoute("/api/v1/mobile/ventures/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const ventureId = params.id;
        if (!UUID_RE.test(ventureId)) {
          return api.mobileError("invalid_id", "Invalid venture identifier.", 400);
        }

        const { ctx } = auth;
        const [ventureRes, membersRes, docsRes, metricsRes] = await Promise.all([
          ctx.supabase.from("ventures").select("*").eq("id", ventureId).maybeSingle(),
          ctx.supabase
            .from("venture_members")
            .select("id, user_id, role, title, status, can_edit, can_submit, can_manage_team")
            .eq("venture_id", ventureId)
            .eq("status", "active"),
          ctx.supabase
            .from("venture_documents")
            .select(
              "id, title, doc_type, visibility, storage_path, external_url, mime_type, created_at",
            )
            .eq("venture_id", ventureId)
            .order("created_at", { ascending: false }),
          ctx.supabase
            .from("venture_metrics")
            .select(
              "id, period_label, customers_count, monthly_revenue_usd, operating_metric_label, operating_metric_value, traction_summary",
            )
            .eq("venture_id", ventureId)
            .order("created_at", { ascending: false })
            .limit(8),
        ]);

        if (ventureRes.error) {
          return api.mobileError("venture_load_failed", ventureRes.error.message, 500);
        }
        const v = ventureRes.data;
        if (!v) {
          return api.mobileError("not_found", "Venture not found or access denied.", 404);
        }

        const rawMembers = membersRes.data ?? [];
        const myMembership = rawMembers.find((m) => m.user_id === ctx.userId);
        const isOwner = v.owner_id === ctx.userId;

        const memberUserIds = Array.from(
          new Set([v.owner_id, ...rawMembers.map((m) => m.user_id)]),
        );
        const { data: memberProfiles } = await ctx.supabase
          .from("profiles")
          .select("id, name, dot_id")
          .in("id", memberUserIds);

        const profileMap = new Map((memberProfiles ?? []).map((p) => [p.id, p]));

        const members = rawMembers.map((m) => {
          const prof = profileMap.get(m.user_id);
          return {
            id: m.id,
            userId: m.user_id,
            name: prof?.name || "DOT Builder",
            dotId: prof?.dot_id ?? null,
            role: m.role,
            title: m.title,
            status: m.status,
          };
        });

        const lifecycleStatus = v.lifecycle_status as VentureLifecycleStatus;
        const payload: MobileVentureDetailResponse = {
          apiVersion: DOT_MOBILE_API_VERSION,
          venture: {
            id: v.id,
            slug: v.slug,
            name: v.name,
            tagline: v.tagline,
            sector: v.sector,
            stage: v.stage,
            lifecycleStatus: v.lifecycle_status,
            country: v.country,
            city: v.city,
            description: v.description,
            businessModel: v.business_model,
            websiteUrl: v.website_url,
            reviewFeedback: v.review_feedback,
            submittedAt: v.submitted_at,
            publishedAt: v.published_at,
            myRole: isOwner ? "owner" : (myMembership?.role ?? "viewer"),
            canEdit: isOwner || Boolean(myMembership?.can_edit),
            canSubmit: isOwner || Boolean(myMembership?.can_submit),
            canManageTeam: isOwner || Boolean(myMembership?.can_manage_team),
            isEditableStatus: isVentureEditableStatus(lifecycleStatus),
            updatedAt: v.updated_at,
          },
          members,
          documents: (docsRes.data ?? []).map((d) => ({
            id: d.id,
            title: d.title,
            docType: d.doc_type,
            visibility: d.visibility,
            storagePath: d.storage_path,
            externalUrl: d.external_url,
            mimeType: d.mime_type,
            createdAt: d.created_at,
          })),
          metrics: (metricsRes.data ?? []).map((m) => ({
            id: m.id,
            periodLabel: m.period_label,
            customersCount: m.customers_count,
            monthlyRevenueUsd: m.monthly_revenue_usd,
            operatingMetricLabel: m.operating_metric_label,
            operatingMetricValue: m.operating_metric_value,
            tractionSummary: m.traction_summary,
          })),
        };

        return api.mobileJson(payload);
      },

      PATCH: async ({ request, params }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const ventureId = params.id;
        if (!UUID_RE.test(ventureId)) {
          return api.mobileError("invalid_id", "Invalid venture identifier.", 400);
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return api.mobileError("invalid_json", "Request body must be valid JSON.", 400);
        }

        const parsed = mobileUpdateVentureSchema.safeParse(rawBody);
        if (!parsed.success) {
          return api.mobileError(
            "validation_error",
            parsed.error.issues[0]?.message || "Invalid venture update.",
            400,
          );
        }

        const { ctx } = auth;
        const data = parsed.data;

        if (data.action === "submit_for_review") {
          const { error: transErr } = await ctx.supabase.rpc("transition_venture_lifecycle", {
            _venture_id: ventureId,
            _to_status: "submitted",
            _feedback: "Submitted for DOT review from DOT Native Mobile",
          });
          if (transErr) {
            return api.mobileError("submit_failed", transErr.message, 400);
          }
          return api.mobileJson({
            apiVersion: DOT_MOBILE_API_VERSION,
            success: true,
            lifecycleStatus: "submitted",
          });
        }

        const { data: existing, error: loadErr } = await ctx.supabase
          .from("ventures")
          .select("id, lifecycle_status")
          .eq("id", ventureId)
          .maybeSingle();

        if (loadErr || !existing) {
          return api.mobileError("not_found", "Venture not found or access denied.", 404);
        }

        if (!isVentureEditableStatus(existing.lifecycle_status as VentureLifecycleStatus)) {
          return api.mobileError(
            "venture_locked",
            "This venture is currently locked while under review or archived.",
            409,
          );
        }

        const patch: Database["public"]["Tables"]["ventures"]["Update"] = {};
        if (data.name !== undefined) patch.name = data.name;
        if (data.sector !== undefined) patch.sector = data.sector;
        if (data.stage !== undefined) patch.stage = data.stage;
        if (data.tagline !== undefined) patch.tagline = data.tagline || null;
        if (data.description !== undefined) patch.description = data.description || null;
        if (data.businessModel !== undefined) patch.business_model = data.businessModel || null;
        if (data.country !== undefined) patch.country = data.country || null;
        if (data.city !== undefined) patch.city = data.city || null;
        if (data.websiteUrl !== undefined) patch.website_url = data.websiteUrl || null;

        if (Object.keys(patch).length > 0) {
          const { error: updErr } = await ctx.supabase
            .from("ventures")
            .update(patch)
            .eq("id", ventureId);
          if (updErr) {
            return api.mobileError("venture_update_failed", updErr.message, 400);
          }
        }

        return api.mobileJson({
          apiVersion: DOT_MOBILE_API_VERSION,
          success: true,
        });
      },

      POST: async ({ request, params }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const ventureId = params.id;
        if (!UUID_RE.test(ventureId)) {
          return api.mobileError("invalid_id", "Invalid venture identifier.", 400);
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return api.mobileError("invalid_json", "Request body must be valid JSON.", 400);
        }

        const parsed = mobileAttachDocumentSchema.safeParse(rawBody);
        if (!parsed.success) {
          return api.mobileError(
            "validation_error",
            parsed.error.issues[0]?.message || "Invalid document payload.",
            400,
          );
        }

        const doc = parsed.data;
        if (!doc.storagePath && !doc.externalUrl) {
          return api.mobileError(
            "missing_source",
            "Provide an uploaded file path or an https:// document link.",
            400,
          );
        }

        const { data: inserted, error: insErr } = await auth.ctx.supabase
          .from("venture_documents")
          .insert({
            venture_id: ventureId,
            uploaded_by: auth.ctx.userId,
            title: doc.title,
            doc_type: doc.docType,
            visibility: doc.visibility,
            storage_path: doc.storagePath ?? null,
            external_url: doc.externalUrl ?? null,
            mime_type: doc.mimeType ?? null,
            size_bytes: doc.sizeBytes ?? null,
          })
          .select(
            "id, title, doc_type, visibility, storage_path, external_url, mime_type, created_at",
          )
          .single();

        if (insErr) {
          return api.mobileError("document_attach_failed", insErr.message, 400);
        }

        return api.mobileJson(
          {
            apiVersion: DOT_MOBILE_API_VERSION,
            document: {
              id: inserted.id,
              title: inserted.title,
              docType: inserted.doc_type,
              visibility: inserted.visibility,
              storagePath: inserted.storage_path,
              externalUrl: inserted.external_url,
              mimeType: inserted.mime_type,
              createdAt: inserted.created_at,
            },
          },
          201,
        );
      },
    },
  },
});
