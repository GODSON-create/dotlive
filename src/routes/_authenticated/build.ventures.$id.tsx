import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Globe,
  History,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
  Users,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { AFRICAN_COUNTRIES, INDUSTRIES, VENTURE_STAGES, formatUsdCompact, type VentureStage } from "@/lib/constants";
import {
  VENTURE_DOC_TYPE_LABELS,
  VENTURE_DOC_TYPES,
  VENTURE_ROLE_LABELS,
  VENTURE_STATUS_META,
  VENTURE_VISIBILITY_TIERS,
  isVentureEditableStatus,
  parsePublicContact,
  parseVisibilityConfig,
  type VentureDocType,
  type VentureLifecycleStatus,
  type VentureMemberRole,
  type VentureVisibilityConfig,
  type VentureVisibilityTier,
} from "@/lib/ventures";
import {
  addVentureDocumentFn,
  deleteVentureDocumentFn,
  deleteVentureMetricFn,
  getMyVentureDetail,
  getVentureDocumentSignedUrlFn,
  removeVentureMemberFn,
  transitionVentureLifecycleFn,
  updateVentureFn,
  upsertVentureMemberFn,
  upsertVentureMetricFn,
} from "@/lib/ventures.functions";
import {
  deleteVentureMilestoneFn,
  listVentureMilestonesFn,
  upsertVentureMilestoneFn,
} from "@/lib/findr.functions";
import { buildPingSharePayloadFn } from "@/lib/ping.functions";
import { evaluateVentureDossierReadiness } from "@/lib/findr";
import { useAssessments } from "@/hooks/use-dot-data";
import {
  CardSkeleton,
  StatusIndicator,
} from "@/components/dot/DotPrimitives";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Flag, Gauge, Share2, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/build/ventures/$id")({
  head: () => ({
    meta: [{ title: "Manage Venture Dossier — BUILD" }],
  }),
  component: ManageVenturePage,
});

type ManagerTab =
  | "overview"
  | "team"
  | "milestones"
  | "traction"
  | "documents"
  | "visibility"
  | "lifecycle";

const PIPELINE_STEPS: VentureLifecycleStatus[] = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "published",
];

function ManageVenturePage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();

  const getDetail = useServerFn(getMyVentureDetail);
  const updateVenture = useServerFn(updateVentureFn);
  const upsertMember = useServerFn(upsertVentureMemberFn);
  const removeMember = useServerFn(removeVentureMemberFn);
  const upsertMetric = useServerFn(upsertVentureMetricFn);
  const deleteMetric = useServerFn(deleteVentureMetricFn);
  const addDocument = useServerFn(addVentureDocumentFn);
  const deleteDocument = useServerFn(deleteVentureDocumentFn);
  const getDocSignedUrl = useServerFn(getVentureDocumentSignedUrlFn);
  const transitionLifecycle = useServerFn(transitionVentureLifecycleFn);
  const listMilestones = useServerFn(listVentureMilestonesFn);
  const upsertMilestone = useServerFn(upsertVentureMilestoneFn);
  const deleteMilestone = useServerFn(deleteVentureMilestoneFn);
  const buildPingShare = useServerFn(buildPingSharePayloadFn);

  const [tab, setTab] = useState<ManagerTab>("overview");
  const slideOrder: ManagerTab[] = [
    "overview",
    "traction",
    "milestones",
    "visibility",
    "team",
    "documents",
    "lifecycle",
  ];
  const currentSlideIdx = Math.max(0, slideOrder.indexOf(tab));

  // Keyboard arrow slide navigation (ignored while typing inside inputs, selects, or open menus/dialogs)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el?.isContentEditable ||
        el?.closest("[role='combobox'], [role='listbox'], [role='dialog'], [role='menu']")
      ) {
        return;
      }
      if (e.key === "ArrowRight" && currentSlideIdx < slideOrder.length - 1) {
        setTab(slideOrder[currentSlideIdx + 1]);
      } else if (e.key === "ArrowLeft" && currentSlideIdx > 0) {
        setTab(slideOrder[currentSlideIdx - 1]);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentSlideIdx]);
  const assessmentsQuery = useAssessments();

  const detailQuery = useQuery({
    queryKey: ["venture-detail", id],
    queryFn: () => getDetail({ data: { ventureId: id } }),
  });

  const milestonesQuery = useQuery({
    queryKey: ["venture-milestones", id],
    queryFn: () => listMilestones({ data: { ventureId: id } }),
  });

  // Milestone form state
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState("");
  const [msCategory, setMsCategory] = useState<
    "product" | "traction" | "revenue" | "legal" | "hiring" | "fundraising" | "other"
  >("product");
  const [msStatus, setMsStatus] = useState<"planned" | "in_progress" | "completed" | "blocked">(
    "planned",
  );
  const [msTargetDate, setMsTargetDate] = useState("");
  const [msEvidenceUrl, setMsEvidenceUrl] = useState("");
  const [msEvidenceNote, setMsEvidenceNote] = useState("");
  const [msVisibility, setMsVisibility] = useState<VentureVisibilityTier>("investor");

  // Editable overview form state
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [sector, setSector] = useState("Other");
  const [stage, setStage] = useState<VentureStage>("Idea");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [businessModel, setBusinessModel] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [visibilityConfig, setVisibilityConfig] = useState<VentureVisibilityConfig>({
    description: "public",
    traction: "investor",
    documents: "investor",
    team: "public",
    contact: "investor",
  });
  const [contactEmail, setContactEmail] = useState("");
  const [contactWebsite, setContactWebsite] = useState("");
  const [contactLinkedin, setContactLinkedin] = useState("");

  // Team member form
  const [memberDotId, setMemberDotId] = useState("");
  const [memberRole, setMemberRole] = useState<"co_founder" | "team_editor" | "viewer">("co_founder");
  const [memberTitle, setMemberTitle] = useState("");
  const [memberCanEdit, setMemberCanEdit] = useState(true);
  const [memberCanManageTeam, setMemberCanManageTeam] = useState(false);
  const [memberCanSubmit, setMemberCanSubmit] = useState(false);

  // Metric form
  const [periodLabel, setPeriodLabel] = useState("");
  const [customersCount, setCustomersCount] = useState("");
  const [monthlyRevenueUsd, setMonthlyRevenueUsd] = useState("");
  const [opLabel, setOpLabel] = useState("");
  const [opValue, setOpValue] = useState("");
  const [tractionSummary, setTractionSummary] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [metricVisibility, setMetricVisibility] = useState<VentureVisibilityTier>("investor");

  // Document form
  const [docMode, setDocMode] = useState<"link" | "upload">("link");
  const [docType, setDocType] = useState<VentureDocType>("pitch_deck");
  const [docTitle, setDocTitle] = useState("");
  const [docUrl, setDocUrl] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docVisibility, setDocVisibility] = useState<VentureVisibilityTier>("investor");
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);

  useEffect(() => {
    const v = detailQuery.data?.venture;
    if (!v) return;
    setName(v.name);
    setTagline(v.tagline ?? "");
    setSector(v.sector);
    setStage((VENTURE_STAGES.includes(v.stage as VentureStage) ? v.stage : "Idea") as VentureStage);
    setCountry(v.country ?? "");
    setCity(v.city ?? "");
    setBusinessModel(v.business_model ?? "");
    setWebsiteUrl(v.website_url ?? "");
    setLogoUrl(v.logo_url ?? "");
    setDescription(v.description ?? "");
    setVisibilityConfig(parseVisibilityConfig(v.visibility_config));
    const contact = parsePublicContact(v.public_contact);
    setContactEmail(contact.email ?? "");
    setContactWebsite(contact.website ?? "");
    setContactLinkedin(contact.linkedin ?? "");
  }, [detailQuery.data?.venture]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["venture-detail", id] });
    void qc.invalidateQueries({ queryKey: ["my-ventures"] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      updateVenture({
        data: {
          ventureId: id,
          name,
          sector,
          stage,
          country: country || null,
          city: city || null,
          tagline: tagline || null,
          description: description || null,
          business_model: businessModel || null,
          website_url: websiteUrl || null,
          logo_url: logoUrl || null,
          visibility_config: visibilityConfig,
          public_contact: {
            email: contactEmail || null,
            website: contactWebsite || null,
            linkedin: contactLinkedin || null,
          },
        },
      }),
    onSuccess: () => {
      toast.success("Venture changes saved.");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save venture"),
  });

  const lifecycleMutation = useMutation({
    mutationFn: (params: { toStatus: VentureLifecycleStatus; feedback?: string }) =>
      transitionLifecycle({
        data: { ventureId: id, toStatus: params.toStatus, feedback: params.feedback ?? null },
      }),
    onSuccess: (_res, vars) => {
      toast.success(`Venture moved to ${VENTURE_STATUS_META[vars.toStatus].label}.`);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Status update failed"),
  });

  const addMemberMutation = useMutation({
    mutationFn: () =>
      upsertMember({
        data: {
          ventureId: id,
          dotId: memberDotId,
          role: memberRole,
          title: memberTitle || null,
          canEdit: memberRole === "viewer" ? false : memberCanEdit,
          canManageTeam: memberRole === "co_founder" ? memberCanManageTeam : false,
          canSubmit: memberRole === "viewer" ? false : memberCanSubmit,
        },
      }),
    onSuccess: () => {
      toast.success("Team member updated.");
      setMemberDotId("");
      setMemberTitle("");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not update team"),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (targetUserId: string) =>
      removeMember({ data: { ventureId: id, targetUserId } }),
    onSuccess: () => {
      toast.success("Team member removed.");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not remove member"),
  });

  const addMetricMutation = useMutation({
    mutationFn: () =>
      upsertMetric({
        data: {
          ventureId: id,
          periodLabel,
          customersCount: customersCount ? Number(customersCount) : null,
          monthlyRevenueUsd: monthlyRevenueUsd ? Number(monthlyRevenueUsd) : null,
          operatingMetricLabel: opLabel || null,
          operatingMetricValue: opValue || null,
          tractionSummary: tractionSummary || null,
          evidenceUrl: evidenceUrl || null,
          evidenceNote: evidenceNote || null,
          visibility: metricVisibility,
        },
      }),
    onSuccess: () => {
      toast.success("Traction record added.");
      setPeriodLabel("");
      setCustomersCount("");
      setMonthlyRevenueUsd("");
      setOpLabel("");
      setOpValue("");
      setTractionSummary("");
      setEvidenceUrl("");
      setEvidenceNote("");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not add metric"),
  });

  const deleteMetricMutation = useMutation({
    mutationFn: (metricId: string) => deleteMetric({ data: { metricId } }),
    onSuccess: () => {
      toast.success("Metric deleted.");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not delete metric"),
  });

  const addDocMutation = useMutation({
    mutationFn: async () => {
      if (docMode === "upload") {
        if (!docFile) throw new Error("Choose a file to upload.");
        if (docFile.size > 15 * 1024 * 1024) {
          throw new Error("File must be 15 MB or smaller.");
        }
        const safeName = docFile.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
        const storagePath = `ventures/${id}/${Date.now()}_${safeName}`;
        const { error: upErr } = await supabase.storage
          .from("venture-documents")
          .upload(storagePath, docFile, {
            contentType: docFile.type || "application/octet-stream",
            upsert: false,
          });
        if (upErr) throw new Error(upErr.message || "Could not upload document file.");
        return addDocument({
          data: {
            ventureId: id,
            docType,
            title: docTitle || docFile.name,
            storagePath,
            mimeType: docFile.type || "application/octet-stream",
            sizeBytes: docFile.size,
            visibility: docVisibility,
          },
        });
      }
      return addDocument({
        data: {
          ventureId: id,
          docType,
          title: docTitle,
          externalUrl: docUrl,
          visibility: docVisibility,
        },
      });
    },
    onSuccess: () => {
      toast.success(docMode === "upload" ? "Document uploaded & attached." : "Document attached.");
      setDocTitle("");
      setDocUrl("");
      setDocFile(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not attach document"),
  });

  async function openStoredDocument(documentId: string) {
    setOpeningDocId(documentId);
    try {
      const res = await getDocSignedUrl({ data: { documentId } });
      window.open(res.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open document");
    } finally {
      setOpeningDocId(null);
    }
  }

  const deleteDocMutation = useMutation({
    mutationFn: (documentId: string) => deleteDocument({ data: { documentId } }),
    onSuccess: () => {
      toast.success("Document removed.");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not delete document"),
  });

  const addMilestoneMutation = useMutation({
    mutationFn: () =>
      upsertMilestone({
        data: {
          ventureId: id,
          milestoneId: editingMilestoneId ?? undefined,
          title: msTitle,
          category: msCategory,
          status: msStatus,
          targetDate: msTargetDate || null,
          evidenceUrl: msEvidenceUrl || null,
          evidenceNote: msEvidenceNote || null,
          visibility: msVisibility,
        },
      }),
    onSuccess: () => {
      toast.success(editingMilestoneId ? "Milestone updated." : "Milestone saved.");
      setEditingMilestoneId(null);
      setMsTitle("");
      setMsStatus("planned");
      setMsTargetDate("");
      setMsEvidenceUrl("");
      setMsEvidenceNote("");
      void qc.invalidateQueries({ queryKey: ["venture-milestones", id] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not save milestone"),
  });

  const quickToggleMilestoneMutation = useMutation({
    mutationFn: (m: {
      id: string;
      title: string;
      category: string;
      status: string;
      target_date: string | null;
      evidence_url: string | null;
      evidence_note: string | null;
      visibility: string;
    }) =>
      upsertMilestone({
        data: {
          ventureId: id,
          milestoneId: m.id,
          title: m.title,
          category: m.category as typeof msCategory,
          status: m.status === "completed" ? "in_progress" : "completed",
          targetDate: m.target_date,
          evidenceUrl: m.evidence_url,
          evidenceNote: m.evidence_note,
          visibility: m.visibility as VentureVisibilityTier,
        },
      }),
    onSuccess: () => {
      toast.success("Milestone status updated.");
      void qc.invalidateQueries({ queryKey: ["venture-milestones", id] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not update milestone"),
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: (milestoneId: string) =>
      deleteMilestone({ data: { ventureId: id, milestoneId } }),
    onSuccess: () => {
      toast.success("Milestone removed.");
      void qc.invalidateQueries({ queryKey: ["venture-milestones", id] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not delete milestone"),
  });

  if (detailQuery.isPending) {
    return (
      <AppShell>
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </AppShell>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <AppShell>
        <div className="rounded-[20px] border border-border bg-card p-6 space-y-3">
          <h1 className="font-display text-xl font-semibold">Venture unavailable</h1>
          <p className="text-sm text-muted-foreground">
            {detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "You do not have permission to access this venture."}
          </p>
          <Button variant="outline" asChild>
            <Link to="/build">Return to Build</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const { venture, permissions, members, metrics, documents, auditLog } = detailQuery.data;
  const milestones = (milestonesQuery.data?.milestones ?? []) as Array<{
    id: string;
    title: string;
    category: string;
    status: string;
    target_date: string | null;
    evidence_url: string | null;
    evidence_note: string | null;
    visibility: string;
  }>;
  const milestonesSchemaReady = milestonesQuery.data?.schemaReady ?? true;
  const status = venture.lifecycle_status as VentureLifecycleStatus;
  const statusMeta = VENTURE_STATUS_META[status] ?? VENTURE_STATUS_META.draft;
  const editable = permissions.canEdit && isVentureEditableStatus(status);
  const canSubmitNow =
    permissions.canSubmit && (status === "draft" || status === "changes_requested");
  const canPublishNow = (permissions.canSubmit || permissions.canReview) && status === "approved";

  const dossierReadiness = evaluateVentureDossierReadiness({
    venture,
    membersCount: members.filter((m) => m.status === "active").length,
    metricsCount: metrics.length,
    documentsCount: documents.length,
    milestonesCount: milestones.length,
    hasAvaAssessment: (assessmentsQuery.data?.length ?? 0) > 0,
  });

  return (
    <AppShell>
      {/* Clean Header Bar (Ref A / Ref D style) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/build"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Back to Ventures
        </Link>
        {status === "published" && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-full px-3 text-xs"
              onClick={async () => {
                try {
                  const res = await buildPingShare({
                    data: {
                      kind: "venture",
                      slug: venture.slug,
                      title: venture.name,
                      summary: venture.tagline ?? undefined,
                      origin: window.location.origin,
                    },
                  });
                  await navigator.clipboard.writeText(`${res.shareText}\n${res.deepLink}`);
                  toast.success("Public-safe Ping share preview & deep link copied.");
                } catch {
                  toast.error("Could not generate Ping share link.");
                }
              }}
            >
              <Share2 className="size-3.5 text-primary" />
              Share to Ping
            </Button>
            <Link
              to="/venture/$slug"
              params={{ slug: venture.slug }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              View public page
              <ExternalLink className="size-3.5" strokeWidth={1.75} />
            </Link>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
            <span className="font-mono text-xs text-muted-foreground">/{venture.slug}</span>
          </div>
          <h1 className="truncate font-display text-2xl font-semibold text-foreground sm:text-3xl">
            {venture.name}
          </h1>
          <p className="text-sm text-muted-foreground">{statusMeta.summary}</p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {canSubmitNow && (
            <Button
              variant="default"
              className="h-11 px-5"
              disabled={lifecycleMutation.isPending}
              onClick={() => lifecycleMutation.mutate({ toStatus: "submitted" })}
            >
              {lifecycleMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" strokeWidth={1.75} />
              )}
              Submit for review
            </Button>
          )}
          {canPublishNow && (
            <Button
              variant="default"
              className="h-11 px-5"
              disabled={lifecycleMutation.isPending}
              onClick={() => lifecycleMutation.mutate({ toStatus: "published" })}
            >
              {lifecycleMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Globe className="size-4" strokeWidth={1.75} />
              )}
              Publish venture
            </Button>
          )}
        </div>
      </div>

      {/* Reviewer Feedback Banner */}
      {venture.review_feedback && (
        <div className="mt-5 flex items-start gap-3 rounded-[16px] border border-gold/40 bg-gold/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.75} />
          <div>
            <p className="font-medium text-foreground">Reviewer feedback</p>
            <p className="mt-0.5 text-muted-foreground">{venture.review_feedback}</p>
          </div>
        </div>
      )}

      {/* Guided Venture Dossier Readiness Panel (Part 4 First-Class Dossier Experience) */}
      <section className="mt-5 rounded-[22px] border border-border bg-card p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Sparkles className="size-3.5" strokeWidth={1.85} />
              Guided Venture Dossier Readiness
            </p>
            <h2 className="font-display text-base font-bold text-foreground">
              {dossierReadiness.completedCount} of {dossierReadiness.totalCount} dossier sections complete
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-display text-2xl font-bold text-foreground tabular-nums">
              {dossierReadiness.percent}%
            </span>
            <Button variant="outline" size="sm" className="h-9 rounded-full px-3.5" asChild>
              <Link to="/vantage">
                <Gauge className="size-3.5" />
                AVA Readiness
              </Link>
            </Button>
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${dossierReadiness.percent}%` }}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {dossierReadiness.items.map((item) =>
            item.section === "ava" ? (
              <Link
                key={item.id}
                to="/vantage"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  item.complete
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-surface-elevated/60 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                <CheckCircle2 className="size-3.5" />
                {item.label}
              </Link>
            ) : (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.section as ManagerTab)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  item.complete
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-surface-elevated/60 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                <CheckCircle2 className="size-3.5" />
                {item.label}
              </button>
            ),
          )}
        </div>

        {dossierReadiness.nextAction && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-primary/20 bg-primary/[0.05] px-3.5 py-2.5 text-xs">
            <span className="text-foreground">
              <strong className="font-semibold">Next step:</strong> {dossierReadiness.nextAction.hint}
            </span>
            {dossierReadiness.nextAction.section !== "ava" && (
              <button
                type="button"
                onClick={() => setTab(dossierReadiness.nextAction!.section as ManagerTab)}
                className="font-semibold text-primary hover:underline"
              >
                Go to section →
              </button>
            )}
          </div>
        )}
      </section>

      {/* Swipeable / Keyboard-Accessible Venture Dossier Slide Switcher (Part D) */}
      <div className="mt-6 flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Venture dossier slides"
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-1"
        >
          {(
            [
              { value: "overview", label: "1. Overview" },
              { value: "traction", label: "2. Traction", count: metrics.length },
              { value: "milestones", label: "3. Milestones", count: milestones.length },
              { value: "visibility", label: "4. Privacy & Contact" },
              { value: "team", label: "5. Team", count: members.filter((m) => m.status === "active").length },
              { value: "documents", label: "6. Documents", count: documents.length },
              { value: "lifecycle", label: "7. Lifecycle" },
            ] as { value: ManagerTab; label: string; count?: number }[]
          ).map((item) => {
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.value)}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all",
                  active
                    ? "border-hero-ink bg-hero-ink text-hero-ink-foreground dark:border-primary dark:bg-primary dark:text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[10px] tabular-nums dark:bg-black/20">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="hidden shrink-0 items-center gap-1 sm:flex">
          <button
            type="button"
            aria-label="Previous dossier slide"
            disabled={currentSlideIdx === 0}
            onClick={() => setTab(slideOrder[currentSlideIdx - 1])}
            className="flex size-9 items-center justify-center rounded-full border border-border bg-card hover:bg-muted disabled:opacity-35"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="min-w-10 text-center text-xs text-muted-foreground tabular-nums">
            {currentSlideIdx + 1}/{slideOrder.length}
          </span>
          <button
            type="button"
            aria-label="Next dossier slide"
            disabled={currentSlideIdx === slideOrder.length - 1}
            onClick={() => setTab(slideOrder[currentSlideIdx + 1])}
            className="flex size-9 items-center justify-center rounded-full border border-border bg-card hover:bg-muted disabled:opacity-35"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* TAB: Business Milestones (Part 4) */}
      {tab === "milestones" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {!milestonesSchemaReady && (
              <div className="rounded-[16px] border border-gold/30 bg-gold/8 p-4 text-xs text-foreground">
                Migration <span className="font-mono">0010_security_hardening_and_findr_assets.sql</span>{" "}
                is ready in the repository and awaits deployment before milestone records persist.
              </div>
            )}
            {milestones.length === 0 ? (
              <div className="rounded-[20px] border border-border bg-card p-6 text-center space-y-2">
                <Flag className="mx-auto size-6 text-muted-foreground" strokeWidth={1.6} />
                <p className="text-sm font-medium text-foreground">No milestones recorded yet</p>
                <p className="text-xs text-muted-foreground">
                  Track incorporation, product launches, commercial contracts, and fundraising readiness milestones with verifiable evidence.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card">
                {milestones.map((m) => (
                  <div key={m.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">{m.title}</p>
                        <StatusIndicator
                          label={m.status.replace("_", " ")}
                          tone={
                            m.status === "completed"
                              ? "emerald"
                              : m.status === "blocked"
                                ? "destructive"
                                : "gold"
                          }
                        />
                      </div>
                      <p className="text-xs text-muted-foreground capitalize">
                        {m.category} · {m.visibility} visibility
                        {m.target_date ? ` · Target ${m.target_date}` : ""}
                      </p>
                      {m.evidence_note && (
                        <p className="text-xs text-muted-foreground">{m.evidence_note}</p>
                      )}
                      {m.evidence_url && (
                        <a
                          href={m.evidence_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          Supporting evidence <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>
                    {editable && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={
                            m.status === "completed"
                              ? `Mark ${m.title} in progress`
                              : `Mark ${m.title} completed`
                          }
                          title={
                            m.status === "completed" ? "Mark in progress" : "Mark completed"
                          }
                          disabled={quickToggleMilestoneMutation.isPending}
                          onClick={() => quickToggleMilestoneMutation.mutate(m)}
                          className={cn(
                            "text-muted-foreground hover:text-primary",
                            m.status === "completed" && "text-primary",
                          )}
                        >
                          <CheckCircle2 className="size-4" strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${m.title}`}
                          onClick={() => {
                            setEditingMilestoneId(m.id);
                            setMsTitle(m.title);
                            setMsCategory(m.category as typeof msCategory);
                            setMsStatus(m.status as typeof msStatus);
                            setMsTargetDate(m.target_date ?? "");
                            setMsEvidenceUrl(m.evidence_url ?? "");
                            setMsEvidenceNote(m.evidence_note ?? "");
                            setMsVisibility(m.visibility as VentureVisibilityTier);
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-4" strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${m.title}`}
                          onClick={() => deleteMilestoneMutation.mutate(m.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" strokeWidth={1.75} />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {editable && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMilestoneMutation.mutate();
              }}
              className="space-y-4 rounded-[20px] border border-border bg-card p-5 lg:col-span-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold">
                  {editingMilestoneId ? "Edit business milestone" : "Record business milestone"}
                </h3>
                {editingMilestoneId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setEditingMilestoneId(null);
                      setMsTitle("");
                      setMsStatus("planned");
                      setMsTargetDate("");
                      setMsEvidenceUrl("");
                      setMsEvidenceNote("");
                    }}
                  >
                    Cancel edit
                  </Button>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ms-title">Milestone title</Label>
                <Input
                  id="ms-title"
                  required
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="e.g. Completed CAC incorporation & pilot launch"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-cat">Category</Label>
                  <Select
                    value={msCategory}
                    onValueChange={(v) => setMsCategory(v as typeof msCategory)}
                  >
                    <SelectTrigger id="ms-cat">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["product", "traction", "revenue", "legal", "hiring", "fundraising", "other"].map(
                        (c) => (
                          <SelectItem key={c} value={c} className="capitalize">
                            {c}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-status">Status</Label>
                  <Select
                    value={msStatus}
                    onValueChange={(v) => setMsStatus(v as typeof msStatus)}
                  >
                    <SelectTrigger id="ms-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planned">Planned</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="blocked">Blocked</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-date">Target date</Label>
                  <Input
                    id="ms-date"
                    type="date"
                    value={msTargetDate}
                    onChange={(e) => setMsTargetDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-vis">Visibility</Label>
                  <Select
                    value={msVisibility}
                    onValueChange={(v) => setMsVisibility(v as VentureVisibilityTier)}
                  >
                    <SelectTrigger id="ms-vis">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VENTURE_VISIBILITY_TIERS.map((tier) => (
                        <SelectItem key={tier} value={tier} className="capitalize">
                          {tier}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ms-url">Supporting evidence URL (HTTPS, optional)</Label>
                <Input
                  id="ms-url"
                  type="url"
                  value={msEvidenceUrl}
                  onChange={(e) => setMsEvidenceUrl(e.target.value)}
                  placeholder="https://"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ms-note">Notes / outcome</Label>
                <Textarea
                  id="ms-note"
                  rows={2}
                  value={msEvidenceNote}
                  onChange={(e) => setMsEvidenceNote(e.target.value)}
                  placeholder="Measurable outcome or verification note"
                />
              </div>
              <Button
                type="submit"
                className="h-11 w-full rounded-full"
                disabled={addMilestoneMutation.isPending}
              >
                {addMilestoneMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : editingMilestoneId ? (
                  <Save className="size-4" strokeWidth={1.8} />
                ) : (
                  <Plus className="size-4" strokeWidth={1.8} />
                )}
                {editingMilestoneId ? "Update milestone" : "Save milestone"}
              </Button>
            </form>
          )}
        </div>
      )}

      {/* TAB 1: Overview */}
      {tab === "overview" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="mt-6 max-w-3xl space-y-5 rounded-[20px] border border-border bg-card p-5 sm:p-6"
        >
          {!editable && (
            <div className="flex items-center gap-2 rounded-[10px] border border-border bg-muted/50 px-3.5 py-2.5 text-xs text-muted-foreground">
              <Lock className="size-4 shrink-0" strokeWidth={1.75} />
              <span>
                {!permissions.canEdit
                  ? "Read-only access — ask the venture owner for edit permissions."
                  : `Editing is locked while status is "${statusMeta.label}".`}
              </span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">Venture name</Label>
              <Input
                id="edit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!editable}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-tagline">Tagline</Label>
              <Input
                id="edit-tagline"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                disabled={!editable}
                maxLength={180}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-sector">Sector</Label>
              <Select value={sector} onValueChange={setSector} disabled={!editable}>
                <SelectTrigger id="edit-sector">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((i) => (
                    <SelectItem key={i} value={i}>
                      {i}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-stage">Stage</Label>
              <Select
                value={stage}
                onValueChange={(v) => setStage(v as VentureStage)}
                disabled={!editable}
              >
                <SelectTrigger id="edit-stage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VENTURE_STAGES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-country">Country</Label>
              <Select value={country || undefined} onValueChange={setCountry} disabled={!editable}>
                <SelectTrigger id="edit-country">
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {AFRICAN_COUNTRIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-city">City</Label>
              <Input
                id="edit-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={!editable}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-description">Description</Label>
            <Textarea
              id="edit-description"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!editable}
              maxLength={4000}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-model">Business model</Label>
            <Textarea
              id="edit-model"
              rows={3}
              value={businessModel}
              onChange={(e) => setBusinessModel(e.target.value)}
              disabled={!editable}
              maxLength={1000}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-website">Website (HTTPS)</Label>
              <Input
                id="edit-website"
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                disabled={!editable}
                placeholder="https://"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-logo">Logo URL (HTTPS)</Label>
              <Input
                id="edit-logo"
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                disabled={!editable}
                placeholder="https://"
              />
            </div>
          </div>

          {editable && (
            <div className="flex justify-end border-t border-border pt-4">
              <Button type="submit" disabled={saveMutation.isPending} className="h-11 px-6">
                {saveMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" strokeWidth={1.75} />
                )}
                Save changes
              </Button>
            </div>
          )}
        </form>
      )}

      {/* TAB 2: Team & Permissions */}
      {tab === "team" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-base font-semibold">Active team</h2>
            <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
              {members
                .filter((m) => m.status !== "revoked")
                .map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {m.profile?.name || "DOT Member"}
                        {m.title ? ` · ${m.title}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span>{VENTURE_ROLE_LABELS[m.role as VentureMemberRole] ?? m.role}</span>
                        {m.profile?.dot_id && (
                          <span className="ml-2 font-mono">{m.profile.dot_id}</span>
                        )}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[
                          m.can_edit && "Can edit",
                          m.can_manage_team && "Can manage team",
                          m.can_submit && "Can submit/publish",
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Read-only"}
                      </p>
                    </div>
                    {permissions.canManageTeam && m.role !== "owner" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove team member"
                        disabled={removeMemberMutation.isPending}
                        onClick={() => removeMemberMutation.mutate(m.user_id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" strokeWidth={1.75} />
                      </Button>
                    )}
                  </div>
                ))}
            </div>
          </div>

          {permissions.canManageTeam && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMemberMutation.mutate();
              }}
              className="space-y-4 rounded-[20px] border border-border bg-card p-5 lg:col-span-5"
            >
              <div className="flex items-center gap-2">
                <Users className="size-4 text-primary" strokeWidth={1.75} />
                <h3 className="font-display text-base font-semibold">Add or update team member</h3>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="member-dot-id">Member DOT ID</Label>
                <Input
                  id="member-dot-id"
                  required
                  value={memberDotId}
                  onChange={(e) => setMemberDotId(e.target.value)}
                  placeholder="DOT-XXXXXX"
                  className="font-mono"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="member-role">Role</Label>
                  <Select
                    value={memberRole}
                    onValueChange={(v) =>
                      setMemberRole(v as "co_founder" | "team_editor" | "viewer")
                    }
                  >
                    <SelectTrigger id="member-role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="co_founder">Co-Founder</SelectItem>
                      <SelectItem value="team_editor">Team Editor</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="member-title">Title (optional)</Label>
                  <Input
                    id="member-title"
                    value={memberTitle}
                    onChange={(e) => setMemberTitle(e.target.value)}
                    placeholder="CTO"
                  />
                </div>
              </div>

              {memberRole !== "viewer" && (
                <div className="space-y-2.5 rounded-[12px] border border-border bg-surface-elevated/50 p-3.5 text-sm">
                  <label className="flex items-center gap-2.5">
                    <Checkbox
                      checked={memberCanEdit}
                      onCheckedChange={(v) => setMemberCanEdit(Boolean(v))}
                    />
                    <span>Can edit venture details, metrics & documents</span>
                  </label>
                  <label className="flex items-center gap-2.5">
                    <Checkbox
                      checked={memberCanSubmit}
                      onCheckedChange={(v) => setMemberCanSubmit(Boolean(v))}
                    />
                    <span>Can submit for review & publish approved venture</span>
                  </label>
                  {memberRole === "co_founder" && (
                    <label className="flex items-center gap-2.5">
                      <Checkbox
                        checked={memberCanManageTeam}
                        onCheckedChange={(v) => setMemberCanManageTeam(Boolean(v))}
                      />
                      <span>Can manage co-founders & team members</span>
                    </label>
                  )}
                </div>
              )}

              <Button
                type="submit"
                className="h-11 w-full"
                disabled={addMemberMutation.isPending}
              >
                {addMemberMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" strokeWidth={1.75} />
                )}
                Save team member
              </Button>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: Traction & Evidence */}
      {tab === "traction" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-base font-semibold">Recorded traction & metrics</h2>
            {metrics.length === 0 ? (
              <div className="rounded-[20px] border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
                No traction snapshots recorded yet. Add real customer, revenue, or operating
                metrics with evidence links.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
                {metrics.map((m) => (
                  <div key={m.id} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-sm font-semibold text-foreground">
                          {m.period_label}
                        </p>
                        <p className="text-xs capitalize text-muted-foreground">
                          Visibility: {m.visibility}
                        </p>
                      </div>
                      {editable && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete metric"
                          onClick={() => deleteMetricMutation.mutate(m.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
                      {m.customers_count !== null && (
                        <span>
                          <span className="text-muted-foreground">Customers: </span>
                          <strong className="font-semibold text-foreground">
                            {m.customers_count.toLocaleString()}
                          </strong>
                        </span>
                      )}
                      {m.monthly_revenue_usd !== null && (
                        <span>
                          <span className="text-muted-foreground">Monthly revenue: </span>
                          <strong className="font-semibold text-primary">
                            {formatUsdCompact(Number(m.monthly_revenue_usd))}
                          </strong>
                        </span>
                      )}
                      {m.operating_metric_label && m.operating_metric_value && (
                        <span>
                          <span className="text-muted-foreground">{m.operating_metric_label}: </span>
                          <strong className="font-semibold text-foreground">
                            {m.operating_metric_value}
                          </strong>
                        </span>
                      )}
                    </div>
                    {m.traction_summary && (
                      <p className="text-xs text-muted-foreground">{m.traction_summary}</p>
                    )}
                    {m.evidence_url && (
                      <a
                        href={m.evidence_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Supporting evidence
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {editable && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMetricMutation.mutate();
              }}
              className="space-y-4 rounded-[20px] border border-border bg-card p-5 lg:col-span-5"
            >
              <h3 className="font-display text-base font-semibold">Add traction snapshot</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="metric-period">Period</Label>
                  <Input
                    id="metric-period"
                    required
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    placeholder="Q4 2026"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="metric-visibility">Visibility</Label>
                  <Select
                    value={metricVisibility}
                    onValueChange={(v) => setMetricVisibility(v as VentureVisibilityTier)}
                  >
                    <SelectTrigger id="metric-visibility">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VENTURE_VISIBILITY_TIERS.map((tier) => (
                        <SelectItem key={tier} value={tier} className="capitalize">
                          {tier}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="metric-customers">Customers</Label>
                  <Input
                    id="metric-customers"
                    type="number"
                    min={0}
                    value={customersCount}
                    onChange={(e) => setCustomersCount(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="metric-revenue">Monthly revenue (USD)</Label>
                  <Input
                    id="metric-revenue"
                    type="number"
                    min={0}
                    step="0.01"
                    value={monthlyRevenueUsd}
                    onChange={(e) => setMonthlyRevenueUsd(e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="metric-op-label">Operating metric</Label>
                  <Input
                    id="metric-op-label"
                    value={opLabel}
                    onChange={(e) => setOpLabel(e.target.value)}
                    placeholder="Active pilots"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="metric-op-value">Value</Label>
                  <Input
                    id="metric-op-value"
                    value={opValue}
                    onChange={(e) => setOpValue(e.target.value)}
                    placeholder="14 enterprise pilots"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="metric-summary">Context summary</Label>
                <Textarea
                  id="metric-summary"
                  rows={2}
                  value={tractionSummary}
                  onChange={(e) => setTractionSummary(e.target.value)}
                  placeholder="Brief factual context for these figures"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="metric-evidence">Evidence URL (HTTPS, optional)</Label>
                <Input
                  id="metric-evidence"
                  type="url"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  placeholder="https://"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="metric-note">Evidence note (optional)</Label>
                <Input
                  id="metric-note"
                  value={evidenceNote}
                  onChange={(e) => setEvidenceNote(e.target.value)}
                  placeholder="Stripe export, signed pilot letter, etc."
                />
              </div>

              <Button
                type="submit"
                className="h-11 w-full"
                disabled={addMetricMutation.isPending}
              >
                {addMetricMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" strokeWidth={1.75} />
                )}
                Record metric
              </Button>
            </form>
          )}
        </div>
      )}

      {/* TAB 4: Pitch Deck & Documents */}
      {tab === "documents" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-base font-semibold">Pitch deck & supporting files</h2>
            {documents.length === 0 ? (
              <div className="rounded-[20px] border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
                No documents attached yet. Attach a pitch deck or supporting evidence with explicit
                public, investor, or private visibility.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 py-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{doc.title}</p>
                        <p className="text-xs capitalize text-muted-foreground">
                          {VENTURE_DOC_TYPE_LABELS[doc.doc_type as VentureDocType] ?? doc.doc_type}{" "}
                          · {doc.visibility}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {doc.storage_path && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Download ${doc.title}`}
                          disabled={openingDocId === doc.id}
                          onClick={() => void openStoredDocument(doc.id)}
                        >
                          {openingDocId === doc.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Download className="size-4" strokeWidth={1.75} />
                          )}
                        </Button>
                      )}
                      {doc.external_url && (
                        <Button variant="ghost" size="icon" asChild>
                          <a
                            href={doc.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${doc.title}`}
                          >
                            <ExternalLink className="size-4" strokeWidth={1.75} />
                          </a>
                        </Button>
                      )}
                      {editable && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${doc.title}`}
                          onClick={() => deleteDocMutation.mutate(doc.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {editable && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addDocMutation.mutate();
              }}
              className="space-y-4 rounded-[20px] border border-border bg-card p-5 lg:col-span-5"
            >
              <h3 className="font-display text-base font-semibold">Attach document</h3>
              <div className="inline-flex w-full rounded-full border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setDocMode("link")}
                  className={cn(
                    "flex-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    docMode === "link"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  HTTPS Link
                </button>
                <button
                  type="button"
                  onClick={() => setDocMode("upload")}
                  className={cn(
                    "flex-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    docMode === "upload"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Upload File
                </button>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc-type">Document type</Label>
                <Select
                  value={docType}
                  onValueChange={(v) => setDocType(v as VentureDocType)}
                >
                  <SelectTrigger id="doc-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VENTURE_DOC_TYPES.map((dt) => (
                      <SelectItem key={dt} value={dt}>
                        {VENTURE_DOC_TYPE_LABELS[dt]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc-title">Title</Label>
                <Input
                  id="doc-title"
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Seed Pitch Deck (Q4 2026)"
                />
              </div>
              {docMode === "link" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="doc-url">Document URL (HTTPS)</Label>
                  <Input
                    id="doc-url"
                    type="url"
                    required
                    value={docUrl}
                    onChange={(e) => setDocUrl(e.target.value)}
                    placeholder="https://"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="doc-file">Upload file (PDF, DOCX, XLSX, PNG/JPG · max 15 MB)</Label>
                  <Input
                    id="doc-file"
                    type="file"
                    required
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      setDocFile(f);
                      if (f && !docTitle.trim()) {
                        setDocTitle(f.name.replace(/\.[^.]+$/, ""));
                      }
                    }}
                    className="cursor-pointer file:mr-3 file:rounded-full file:border-0 file:bg-primary/15 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary"
                  />
                  {docFile && (
                    <p className="text-xs text-muted-foreground">
                      Selected: {docFile.name} ({(docFile.size / 1024 / 1024).toFixed(2)} MB)
                    </p>
                  )}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="doc-visibility">Visibility tier</Label>
                <Select
                  value={docVisibility}
                  onValueChange={(v) => setDocVisibility(v as VentureVisibilityTier)}
                >
                  <SelectTrigger id="doc-visibility">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VENTURE_VISIBILITY_TIERS.map((tier) => (
                      <SelectItem key={tier} value={tier} className="capitalize">
                        {tier}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" className="h-11 w-full" disabled={addDocMutation.isPending}>
                {addDocMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : docMode === "upload" ? (
                  <Upload className="size-4" strokeWidth={1.75} />
                ) : (
                  <Plus className="size-4" strokeWidth={1.75} />
                )}
                {docMode === "upload" ? "Upload & attach" : "Attach document"}
              </Button>
            </form>
          )}
        </div>
      )}

      {/* TAB 5: Visibility & Contact Controls */}
      {tab === "visibility" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="mt-6 max-w-3xl space-y-6 rounded-[20px] border border-border bg-card p-5 sm:p-6"
        >
          <div>
            <h2 className="font-display text-base font-semibold">
              Section visibility controls
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Private sections are visible only to your venture team and DOT reviewers. Investor
              sections require a verified investor or capital partner role.
            </p>
          </div>

          <div className="divide-y divide-border">
            {(
              [
                { key: "description", label: "Venture description & model" },
                { key: "team", label: "Co-founders & team roster" },
                { key: "traction", label: "Traction & operating metrics" },
                { key: "documents", label: "Pitch deck & supporting documents" },
                { key: "contact", label: "Contact channels" },
              ] as const
            ).map((row) => (
              <div
                key={row.key}
                className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-sm font-medium text-foreground">{row.label}</span>
                <Select
                  value={visibilityConfig[row.key]}
                  disabled={!editable}
                  onValueChange={(v) =>
                    setVisibilityConfig((prev) => ({
                      ...prev,
                      [row.key]: v as VentureVisibilityTier,
                    }))
                  }
                >
                  <SelectTrigger className="w-40 capitalize">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VENTURE_VISIBILITY_TIERS.map((tier) => (
                      <SelectItem key={tier} value={tier} className="capitalize">
                        {tier}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>

          <div className="space-y-4 border-t border-border pt-5">
            <h3 className="font-display text-sm font-semibold">Approved contact details</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="contact-email">Contact email</Label>
                <Input
                  id="contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  disabled={!editable}
                  placeholder="founders@venture.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-website">Website (HTTPS)</Label>
                <Input
                  id="contact-website"
                  type="url"
                  value={contactWebsite}
                  onChange={(e) => setContactWebsite(e.target.value)}
                  disabled={!editable}
                  placeholder="https://"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-linkedin">LinkedIn (HTTPS)</Label>
                <Input
                  id="contact-linkedin"
                  type="url"
                  value={contactLinkedin}
                  onChange={(e) => setContactLinkedin(e.target.value)}
                  disabled={!editable}
                  placeholder="https://linkedin.com/company/..."
                />
              </div>
            </div>
          </div>

          {editable && (
            <div className="flex justify-end border-t border-border pt-4">
              <Button type="submit" disabled={saveMutation.isPending} className="h-11 px-6">
                {saveMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" strokeWidth={1.75} />
                )}
                Save visibility settings
              </Button>
            </div>
          )}
        </form>
      )}

      {/* TAB 6: Lifecycle & Audit History */}
      {tab === "lifecycle" && (
        <div className="mt-6 space-y-6">
          <div className="rounded-[20px] border border-border bg-card p-5 space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold">Controlled lifecycle</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Every public listing passes structured review before publication.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {PIPELINE_STEPS.map((step) => {
                const reached =
                  PIPELINE_STEPS.indexOf(status) >= PIPELINE_STEPS.indexOf(step) &&
                  PIPELINE_STEPS.includes(status);
                const current = status === step;
                return (
                  <div
                    key={step}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                      current
                        ? "border-primary bg-primary/10 text-primary"
                        : reached
                          ? "border-primary/30 text-foreground"
                          : "border-border text-muted-foreground"
                    }`}
                  >
                    {reached && <CheckCircle2 className="size-3.5 text-primary" />}
                    <span>{VENTURE_STATUS_META[step].label}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              {canSubmitNow && (
                <Button
                  variant="default"
                  disabled={lifecycleMutation.isPending}
                  onClick={() => lifecycleMutation.mutate({ toStatus: "submitted" })}
                >
                  <Send className="size-4" strokeWidth={1.75} />
                  Submit for review
                </Button>
              )}
              {canPublishNow && (
                <Button
                  variant="default"
                  disabled={lifecycleMutation.isPending}
                  onClick={() => lifecycleMutation.mutate({ toStatus: "published" })}
                >
                  <Globe className="size-4" strokeWidth={1.75} />
                  Publish venture
                </Button>
              )}
              {permissions.isOwner &&
                (status === "changes_requested" || status === "rejected") && (
                  <Button
                    variant="outline"
                    disabled={lifecycleMutation.isPending}
                    onClick={() => lifecycleMutation.mutate({ toStatus: "draft" })}
                  >
                    Return to draft
                  </Button>
                )}
              {permissions.canArchive && status !== "archived" && (
                <Button
                  variant="outline"
                  disabled={lifecycleMutation.isPending}
                  onClick={() => setConfirmArchiveOpen(true)}
                >
                  Archive venture
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <History className="size-4 text-muted-foreground" strokeWidth={1.75} />
              <h2 className="font-display text-base font-semibold">Audit history</h2>
            </div>
            {auditLog.length === 0 ? (
              <div className="rounded-[20px] border border-border bg-card p-5 text-sm text-muted-foreground">
                No audit events recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
                {auditLog.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono text-xs font-medium text-foreground">{evt.action}</p>
                      {(evt.from_status || evt.to_status) && (
                        <p className="text-xs text-muted-foreground">
                          {evt.from_status ?? "none"} → {evt.to_status ?? "unchanged"}
                        </p>
                      )}
                      {evt.reason && <p className="text-xs text-muted-foreground">{evt.reason}</p>}
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {new Date(evt.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Archive Dialog */}
      <Dialog open={confirmArchiveOpen} onOpenChange={setConfirmArchiveOpen}>
        <DialogContent className="max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold">
              Archive {venture.name}?
            </DialogTitle>
            <DialogDescription>
              Archiving removes this venture from FINDR discovery and locks editing. Audit logs and
              historical records remain preserved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setConfirmArchiveOpen(false)}
              disabled={lifecycleMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={lifecycleMutation.isPending}
              onClick={() => {
                lifecycleMutation.mutate(
                  { toStatus: "archived" },
                  { onSuccess: () => setConfirmArchiveOpen(false) },
                );
              }}
            >
              {lifecycleMutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Confirm archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
