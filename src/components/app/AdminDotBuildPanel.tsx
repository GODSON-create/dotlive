import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  Download,
  Loader2,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  ENTITLEMENT_STATUSES,
  RESOURCE_CATALOG_META,
  RESOURCE_TYPES,
  escapeCsvCell,
  type DotBuildResourceType,
  type EntitlementStatus,
} from "@/lib/dot-build-programme";
import {
  BENEFIT_TYPE_META,
  formatPackageUsd,
  type BenefitType,
  type DotBuildPackageComponent,
  type ValuationStatus,
} from "@/lib/dot-build-package";
import {
  getAdminDotBuildOverviewFn,
  reviewDotBuildApplicationFn,
  submitDotBuildEvaluationFn,
  updateDotBuildPackageConfigFn,
  updateDotBuildPaymentStatusFn,
  updateDotBuildWaitlistStatusFn,
  upsertDotBuildEntitlementFn,
  upsertDotBuildInvestmentRecordFn,
} from "@/lib/dot-build-programme.functions";

type AdminSubView =
  "overview" | "waitlist" | "applications" | "resources" | "package" | "evaluations";

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminDotBuildPanel() {
  const qc = useQueryClient();
  const [subView, setSubView] = useState<AdminSubView>("overview");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Package valuation editor state
  const [editingComp, setEditingComp] = useState<DotBuildPackageComponent | null>(null);
  const [editValStatus, setEditValStatus] = useState<ValuationStatus>("pending_internal_valuation");
  const [editUsd, setEditUsd] = useState("");
  const [editBenefitType, setEditBenefitType] = useState<BenefitType>("guaranteed");
  const [editDuration, setEditDuration] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editReason, setEditReason] = useState("");

  // Entitlement quick form
  const [entBuilderId, setEntBuilderId] = useState("");
  const [entType, setEntType] = useState<DotBuildResourceType>("griot_ai_premium");
  const [entStatus, setEntStatus] = useState<EntitlementStatus>("allocated");
  const [entRef, setEntRef] = useState("");
  const [entNotes, setEntNotes] = useState("");

  // Evaluation form
  const [evalAppId, setEvalAppId] = useState("");
  const [evalStage, setEvalStage] = useState<
    | "preliminary_waitlist"
    | "official_application"
    | "sprint_30_review"
    | "sprint_60_review"
    | "final_evaluation"
  >("official_application");
  const [evalScore, setEvalScore] = useState(4);
  const [evalRec, setEvalRec] = useState<
    "advance" | "admit" | "hold" | "revise" | "decline" | "consider_investment"
  >("advance");
  const [evalFeedback, setEvalFeedback] = useState("");

  // Investment record form
  const [invAppId, setInvAppId] = useState("");
  const [invReadiness, setInvReadiness] = useState<
    | "not_evaluated"
    | "reviewing"
    | "investment_ready"
    | "committee_review"
    | "approved"
    | "declined"
  >("reviewing");
  const [invDecision, setInvDecision] = useState<"pending" | "approved" | "declined" | "deferred">(
    "pending",
  );
  const [invAgreement, setInvAgreement] = useState<
    "none" | "term_sheet" | "drafting" | "signed" | "cancelled"
  >("none");
  const [invAmount, setInvAmount] = useState("");
  const [invDisbursement, setInvDisbursement] = useState<
    "not_started" | "scheduled" | "partial" | "disbursed" | "held"
  >("not_started");
  const [invNotes, setInvNotes] = useState("");

  const loadOverview = useServerFn(getAdminDotBuildOverviewFn);
  const updatePkg = useServerFn(updateDotBuildPackageConfigFn);
  const updateWaitlistStatus = useServerFn(updateDotBuildWaitlistStatusFn);
  const reviewApp = useServerFn(reviewDotBuildApplicationFn);
  const updatePay = useServerFn(updateDotBuildPaymentStatusFn);
  const upsertEnt = useServerFn(upsertDotBuildEntitlementFn);
  const submitEval = useServerFn(submitDotBuildEvaluationFn);
  const upsertInv = useServerFn(upsertDotBuildInvestmentRecordFn);

  const overview = useQuery({
    queryKey: ["admin-dot-build-overview"],
    queryFn: () => loadOverview(),
  });

  const refreshAll = () => qc.invalidateQueries({ queryKey: ["admin-dot-build-overview"] });

  const pkgMutation = useMutation({
    mutationFn: () => {
      if (!editingComp) throw new Error("No package component selected");
      return updatePkg({
        data: {
          key: editingComp.key,
          title: editingComp.title,
          subtitle: editingComp.subtitle,
          durationLabel: editDuration.trim() || editingComp.durationLabel,
          statedValueUsd: editValStatus === "approved" ? Number(editUsd) : null,
          valuationStatus: editValStatus,
          benefitType: editBenefitType,
          deliverables: editingComp.deliverables,
          qualificationNote: editNote.trim() || editingComp.qualificationNote,
          reason: editReason.trim() || "Admin valuation update",
        },
      });
    },
    onSuccess: () => {
      toast.success("Package valuation updated and audited.");
      setEditingComp(null);
      setEditReason("");
      refreshAll();
      qc.invalidateQueries({ queryKey: ["dot-build-package-config"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Update failed"),
  });

  const waitlistMutation = useMutation({
    mutationFn: (vars: { waitlistId: string; status: "invited" | "admitted" | "declined" }) =>
      updateWaitlistStatus({
        data: {
          waitlistId: vars.waitlistId,
          status: vars.status,
          reason: `Admin status transition to ${vars.status}`,
        },
      }),
    onSuccess: () => {
      toast.success("Waitlist status updated.");
      refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Update failed"),
  });

  const appReviewMutation = useMutation({
    mutationFn: (vars: {
      applicationId: string;
      status: "under_review" | "shortlisted" | "admitted" | "rejected";
    }) =>
      reviewApp({
        data: {
          applicationId: vars.applicationId,
          status: vars.status,
          decisionNotes: `Administrative review decision: ${vars.status}`,
        },
      }),
    onSuccess: (_, vars) => {
      toast.success(
        vars.status === "admitted"
          ? "Application admitted and core guaranteed/opportunity entitlements seeded."
          : `Application marked ${vars.status}.`,
      );
      refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Decision failed"),
  });

  const payMutation = useMutation({
    mutationFn: (vars: { paymentId: string; status: "paid" | "waived" | "failed" }) =>
      updatePay({
        data: {
          paymentId: vars.paymentId,
          status: vars.status,
          reason: `Admin payment verification: ${vars.status}`,
        },
      }),
    onSuccess: () => {
      toast.success("Application fee payment record updated.");
      refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Payment update failed"),
  });

  const entMutation = useMutation({
    mutationFn: () =>
      upsertEnt({
        data: {
          builderUserId: entBuilderId.trim(),
          resourceType: entType,
          status: entStatus,
          providerReference: entRef.trim() || undefined,
          allocationNotes: entNotes.trim() || undefined,
          reason: `Admin entitlement update (${entType} -> ${entStatus})`,
        },
      }),
    onSuccess: () => {
      toast.success("Resource entitlement recorded.");
      setEntRef("");
      setEntNotes("");
      refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Entitlement failed"),
  });

  const evalMutation = useMutation({
    mutationFn: () =>
      submitEval({
        data: {
          applicationId: evalAppId,
          evaluationStage: evalStage,
          problemSignificanceScore: evalScore,
          operationalImpactScore: evalScore,
          aiDepthScore: evalScore,
          executionCapabilityScore: evalScore,
          evidenceQualityScore: evalScore,
          commercialViabilityScore: evalScore,
          recommendation: evalRec,
          feedbackSummary: evalFeedback,
        },
      }),
    onSuccess: () => {
      toast.success("Human evaluation recorded.");
      setEvalFeedback("");
      refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Evaluation failed"),
  });

  const invMutation = useMutation({
    mutationFn: () =>
      upsertInv({
        data: {
          applicationId: invAppId,
          readinessStatus: invReadiness,
          decisionStatus: invDecision,
          agreementStatus: invAgreement,
          approvedAmountUsd: invAmount.trim() ? Number(invAmount) : null,
          disbursementStatus: invDisbursement,
          disbursementNotes: invNotes.trim() || undefined,
          reason: `Admin investment pipeline update (${invReadiness} / ${invDecision})`,
        },
      }),
    onSuccess: () => {
      toast.success("Investment pipeline record saved.");
      setInvNotes("");
      refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Investment update failed"),
  });

  const data = overview.data;
  const q = search.trim().toLowerCase();

  const filteredWaitlist = useMemo(() => {
    const list = (data?.waitlist ?? []) as any[];
    return list.filter((w) => {
      if (statusFilter !== "all" && w.status !== statusFilter) return false;
      if (!q) return true;
      return (
        w.full_name?.toLowerCase().includes(q) ||
        w.email?.toLowerCase().includes(q) ||
        w.reference_code?.toLowerCase().includes(q) ||
        w.industry?.toLowerCase().includes(q) ||
        w.venture_name?.toLowerCase().includes(q)
      );
    });
  }, [data?.waitlist, q, statusFilter]);

  const filteredApps = useMemo(() => {
    const list = (data?.applications ?? []) as any[];
    return list.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.application_code?.toLowerCase().includes(q) ||
        a.venture_name?.toLowerCase().includes(q) ||
        a.industry?.toLowerCase().includes(q)
      );
    });
  }, [data?.applications, q, statusFilter]);

  if (overview.isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin text-primary" />
        Loading DOT BUILD 2027 programme operations…
      </div>
    );
  }

  if (overview.error) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        {overview.error instanceof Error
          ? overview.error.message
          : "Could not load DOT BUILD 2027 admin data."}
      </div>
    );
  }

  const m = data!.metrics;

  return (
    <div className="mt-4 space-y-6">
      {!data!.schemaReady && (
        <div className="flex items-start gap-3 rounded-xl border border-gold/40 bg-gold/10 p-4 text-xs text-foreground">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-gold" />
          <div>
            <p className="font-semibold">Migration 0013 Staged — Awaiting Explicit DB Approval</p>
            <p className="mt-0.5 text-muted-foreground">
              Showing real database counts from live tables only (0 fabricated records). Apply{" "}
              <code>drizzle/migrations/0013_dot_build_2027_operating_infrastructure.sql</code> after
              staging verification to persist full applications, entitlements, and configurable
              valuations.
            </p>
          </div>
        </div>
      )}

      {/* Sub-navigation + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "overview", label: "Executive Telemetry" },
              { id: "waitlist", label: `Waitlist (${m.totalWaitlist})` },
              { id: "applications", label: `Applications & Fees (${m.applicationsReceived})` },
              { id: "resources", label: `Resources & Entitlements (${m.entitlementsTotal})` },
              { id: "package", label: "$100K Package Ledger" },
              { id: "evaluations", label: `Evaluations & Investment (${m.evaluationsCount})` },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={subView === tab.id ? "default" : "outline"}
              onClick={() => {
                setSubView(tab.id);
                setStatusFilter("all");
              }}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            downloadCsv(
              "dot-build-2027-waitlist.csv",
              [
                "Reference",
                "Route",
                "Name",
                "Email",
                "Country",
                "Industry",
                "Role",
                "Status",
                "Created",
              ],
              (data!.waitlist as any[]).map((w) => [
                w.reference_code,
                w.entry_route ?? "existing_venture",
                w.full_name,
                w.email,
                w.country,
                w.industry,
                w.builder_role,
                w.status,
                w.created_at,
              ]),
            )
          }
        >
          <Download className="size-3.5" /> Export Waitlist CSV
        </Button>
      </div>

      {/* ================= EXECUTIVE TELEMETRY ================= */}
      {subView === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Total Waitlist",
                value: m.totalWaitlist,
                sub: `Route A: ${m.waitlistExistingVenture} · Route B: ${m.waitlistIndividualBuilders}`,
              },
              {
                label: "Applications Received",
                value: m.applicationsReceived,
                sub: `Under review: ${m.applicationsUnderReview}`,
              },
              {
                label: "Admitted Builders",
                value: m.admittedBuilders,
                sub: `Approved apps: ${m.approvedApplicants} / 10,000 target`,
              },
              {
                label: "Team Matches Formed",
                value: m.teamMatchesCompleted,
                sub: `Pending mutual consent: ${m.teamMatchesPending}`,
              },
              {
                label: "GRIOT AI Premium",
                value: `${m.griotActivatedOrDelivered}/${m.griotTotal}`,
                sub: "Activated or delivered entitlements",
              },
              {
                label: "Google AI Pro",
                value: `${m.googleAiProActivatedOrDelivered}/${m.googleAiProTotal}`,
                sub: "Individual 3-mo subscriptions",
              },
              {
                label: "Venture App Fees Paid",
                value: m.paymentsPaid,
                sub: `Pending verification: ${m.paymentsPending}`,
              },
              {
                label: "Investment Pipeline",
                value: m.investmentPipelineCount,
                sub: `Approved: ${m.investmentApprovedCount} · Evals: ${m.evaluationsCount}`,
              },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-border bg-card p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {kpi.label}
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
                  {kpi.value}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <h3 className="font-display text-base font-bold text-foreground">
              Real Industry Distribution (Waitlist)
            </h3>
            {data!.industryDistribution.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">
                No waitlist submissions recorded in this database yet.
              </p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data!.industryDistribution.map((row) => (
                  <div
                    key={row.industry}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated/40 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-medium text-foreground">{row.industry}</span>
                    <Badge variant="outline" className="font-mono">
                      {row.count}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= WAITLIST ================= */}
      {subView === "waitlist" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, reference, sector…"
                className="pl-9"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="all">All statuses</option>
              <option value="waitlisted">Waitlisted</option>
              <option value="invited">Invited</option>
              <option value="applied">Applied</option>
              <option value="admitted">Admitted</option>
              <option value="declined">Declined</option>
            </select>
          </div>

          {filteredWaitlist.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No waitlist records match the current filter.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredWaitlist.map((w: any) => (
                <div
                  key={w.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {w.reference_code}
                      </span>
                      <span className="font-semibold text-sm text-foreground">{w.full_name}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {(w.entry_route ?? "existing_venture") === "individual_builder"
                          ? "Route B · Individual"
                          : "Route A · Venture"}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px]">
                        {w.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {w.email} · {w.country} · {w.industry}
                      {w.venture_name ? ` · ${w.venture_name}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={waitlistMutation.isPending}
                      onClick={() =>
                        waitlistMutation.mutate({ waitlistId: w.id, status: "invited" })
                      }
                    >
                      Invite
                    </Button>
                    <Button
                      size="sm"
                      disabled={waitlistMutation.isPending}
                      onClick={() =>
                        waitlistMutation.mutate({ waitlistId: w.id, status: "admitted" })
                      }
                    >
                      Admit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={waitlistMutation.isPending}
                      onClick={() =>
                        waitlistMutation.mutate({ waitlistId: w.id, status: "declined" })
                      }
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= APPLICATIONS & SEPARATE FEES ================= */}
      {subView === "applications" && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter applications by code, venture, or sector…"
              className="max-w-sm"
            />
          </div>

          {filteredApps.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No formal DOT BUILD 2027 applications submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredApps.map((a: any) => {
                const pay = (data!.payments as any[]).find((p) => p.application_id === a.id);
                return (
                  <div key={a.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            {a.application_code}
                          </span>
                          <span className="font-display text-sm font-bold">
                            {a.venture_name || "Individual Builder Application"}
                          </span>
                          <Badge variant="outline">{a.status}</Badge>
                          <Badge variant="secondary">
                            {a.fee_required ? "Fee Required ($200/₦300k)" : "Free Matching Pool"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {a.industry} · {a.country} · Technical stage: {a.technical_status}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            appReviewMutation.mutate({
                              applicationId: a.id,
                              status: "shortlisted",
                            })
                          }
                        >
                          Shortlist
                        </Button>
                        <Button
                          size="sm"
                          onClick={() =>
                            appReviewMutation.mutate({
                              applicationId: a.id,
                              status: "admitted",
                            })
                          }
                        >
                          Admit Builder
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            appReviewMutation.mutate({
                              applicationId: a.id,
                              status: "rejected",
                            })
                          }
                        >
                          Decline
                        </Button>
                      </div>
                    </div>

                    {pay && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated/40 px-3 py-2 text-xs">
                        <span>
                          Separate Application Fee: <strong>{pay.amount_display}</strong> (
                          {pay.payment_channel}) · Ref: <code>{pay.provider_reference || "—"}</code>{" "}
                          · Status: <strong>{pay.status}</strong>
                        </span>
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              payMutation.mutate({ paymentId: pay.id, status: "paid" })
                            }
                          >
                            Verify Paid
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              payMutation.mutate({ paymentId: pay.id, status: "waived" })
                            }
                          >
                            Waive
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= RESOURCES & ENTITLEMENTS ================= */}
      {subView === "resources" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-primary" />
              <h3 className="font-display text-base font-bold">
                Allocate / Activate / Deliver Builder Resource Entitlement
              </h3>
            </div>
            <div className="grid gap-3 md:grid-cols-4">
              <div className="space-y-1">
                <Label className="text-xs">Builder User ID (UUID)</Label>
                <Input
                  placeholder="Builder auth UUID"
                  value={entBuilderId}
                  onChange={(e) => setEntBuilderId(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Resource Category</Label>
                <select
                  value={entType}
                  onChange={(e) => setEntType(e.target.value as DotBuildResourceType)}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  {RESOURCE_TYPES.map((rt) => (
                    <option key={rt} value={rt}>
                      {RESOURCE_CATALOG_META[rt].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Lifecycle Status</Label>
                <select
                  value={entStatus}
                  onChange={(e) => setEntStatus(e.target.value as EntitlementStatus)}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  {ENTITLEMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Provider Ref / Seat ID</Label>
                <Input
                  placeholder="e.g. google-pro-seat-104"
                  value={entRef}
                  onChange={(e) => setEntRef(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Input
                placeholder="Allocation / delivery notes (e.g. Lagos Hub confirmed seat)"
                value={entNotes}
                onChange={(e) => setEntNotes(e.target.value)}
                className="flex-1"
              />
              <Button
                size="sm"
                disabled={!entBuilderId.trim() || entMutation.isPending}
                onClick={() => entMutation.mutate()}
              >
                Save Entitlement
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {(data!.entitlements as any[]).length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No resource entitlements recorded yet.
              </p>
            ) : (
              (data!.entitlements as any[]).map((e) => (
                <div
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-semibold">
                      {RESOURCE_CATALOG_META[e.resource_type as DotBuildResourceType]?.label ??
                        e.resource_type}
                    </span>
                    <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                      Builder: {String(e.builder_user_id).slice(0, 8)}…
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{e.benefit_type}</Badge>
                    <Badge>{e.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= CONFIGURABLE $100K PACKAGE LEDGER ================= */}
      {subView === "package" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <Package className="size-5 text-gold" />
              <h3 className="font-display text-lg font-bold">
                Configurable $100,000 Package Valuation Ledger
              </h3>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Approved total:{" "}
              <strong>{formatPackageUsd(data!.packageSummary.approvedTotalUsd)}</strong> · Pending
              internal valuation:{" "}
              <strong>{data!.packageSummary.pendingComponentCount} items</strong>. Updates sync
              immediately to the public website and participant workspace without frontend code
              changes.
            </p>

            <div className="mt-4 space-y-2.5">
              {data!.packageComponents.map((comp) => (
                <div
                  key={comp.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-elevated/35 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">
                      {comp.code}. {comp.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {BENEFIT_TYPE_META[comp.benefitType].shortLabel} · {comp.durationLabel} ·{" "}
                      {comp.valuationStatus === "approved" && comp.statedValueUsd
                        ? formatPackageUsd(comp.statedValueUsd)
                        : "Pending Internal Valuation"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingComp(comp);
                      setEditValStatus(comp.valuationStatus);
                      setEditUsd(comp.statedValueUsd ? String(comp.statedValueUsd) : "");
                      setEditBenefitType(comp.benefitType);
                      setEditDuration(comp.durationLabel);
                      setEditNote(comp.qualificationNote);
                    }}
                  >
                    Configure Valuation
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {editingComp && (
            <div className="rounded-2xl border border-primary/40 bg-card p-5 space-y-4">
              <h4 className="font-display text-base font-bold">
                Edit Component {editingComp.code}: {editingComp.title}
              </h4>
              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Valuation Status</Label>
                  <select
                    value={editValStatus}
                    onChange={(e) => setEditValStatus(e.target.value as ValuationStatus)}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="pending_internal_valuation">Pending Internal Valuation</option>
                    <option value="approved">Approved Stated Value</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Stated Value (USD, only if Approved)</Label>
                  <Input
                    type="number"
                    disabled={editValStatus !== "approved"}
                    value={editValStatus === "approved" ? editUsd : ""}
                    onChange={(e) => setEditUsd(e.target.value)}
                    placeholder="e.g. 10000"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Benefit Certainty</Label>
                  <select
                    value={editBenefitType}
                    onChange={(e) => setEditBenefitType(e.target.value as BenefitType)}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="guaranteed">Guaranteed</option>
                    <option value="opportunity_based">Opportunity-Based</option>
                    <option value="conditional">Conditional</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Access Duration Label</Label>
                  <Input value={editDuration} onChange={(e) => setEditDuration(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Audit Reason *</Label>
                  <Input
                    placeholder="e.g. Finance sign-off ref #2027-04"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Qualification / Boundary Disclosure</Label>
                <Textarea rows={2} value={editNote} onChange={(e) => setEditNote(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => pkgMutation.mutate()}
                  disabled={pkgMutation.isPending}
                >
                  Save Valuation Change
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditingComp(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= EVALUATIONS & INVESTMENT PIPELINE ================= */}
      {subView === "evaluations" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              <h3 className="font-display text-base font-bold">Record Human Evaluation</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={evalAppId}
                onChange={(e) => setEvalAppId(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">Select Application…</option>
                {(data!.applications as any[]).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.application_code} · {a.venture_name || a.industry}
                  </option>
                ))}
              </select>
              <select
                value={evalStage}
                onChange={(e) => setEvalStage(e.target.value as any)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="preliminary_waitlist">Preliminary Waitlist</option>
                <option value="official_application">Official Application</option>
                <option value="sprint_30_review">Day 30 Review</option>
                <option value="sprint_60_review">Day 60 Review</option>
                <option value="final_evaluation">Final Evaluation</option>
              </select>
              <Input
                type="number"
                min={1}
                max={5}
                value={evalScore}
                onChange={(e) =>
                  setEvalScore(Math.max(1, Math.min(5, Number(e.target.value) || 3)))
                }
                placeholder="Rubric score (1-5)"
              />
              <select
                value={evalRec}
                onChange={(e) => setEvalRec(e.target.value as any)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="advance">Advance</option>
                <option value="admit">Admit</option>
                <option value="hold">Hold</option>
                <option value="revise">Revise</option>
                <option value="decline">Decline</option>
                <option value="consider_investment">Consider for Investment</option>
              </select>
            </div>
            <Textarea
              rows={3}
              placeholder="Structured human reviewer feedback (min 10 chars)…"
              value={evalFeedback}
              onChange={(e) => setEvalFeedback(e.target.value)}
            />
            <Button
              size="sm"
              disabled={!evalAppId || evalFeedback.trim().length < 10 || evalMutation.isPending}
              onClick={() => evalMutation.mutate()}
            >
              Submit Human Evaluation
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-gold" />
              <h3 className="font-display text-base font-bold">
                Seed Investment Decision &amp; Disbursement Tracker
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={invAppId}
                onChange={(e) => setInvAppId(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">Select Venture Application…</option>
                {(data!.applications as any[]).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.application_code} · {a.venture_name || a.industry}
                  </option>
                ))}
              </select>
              <select
                value={invReadiness}
                onChange={(e) => setInvReadiness(e.target.value as any)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="not_evaluated">Not Evaluated</option>
                <option value="reviewing">Reviewing</option>
                <option value="investment_ready">Investment Ready</option>
                <option value="committee_review">Committee Review</option>
                <option value="approved">Approved</option>
                <option value="declined">Declined</option>
              </select>
              <select
                value={invDecision}
                onChange={(e) => setInvDecision(e.target.value as any)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="pending">Decision: Pending</option>
                <option value="approved">Decision: Approved</option>
                <option value="declined">Decision: Declined</option>
                <option value="deferred">Decision: Deferred</option>
              </select>
              <select
                value={invAgreement}
                onChange={(e) => setInvAgreement(e.target.value as any)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="none">Agreement: None</option>
                <option value="term_sheet">Term Sheet</option>
                <option value="drafting">Drafting</option>
                <option value="signed">Signed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <Input
                type="number"
                placeholder="Approved USD amount (optional)"
                value={invAmount}
                onChange={(e) => setInvAmount(e.target.value)}
              />
              <select
                value={invDisbursement}
                onChange={(e) => setInvDisbursement(e.target.value as any)}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="not_started">Disbursement: Not Started</option>
                <option value="scheduled">Scheduled</option>
                <option value="partial">Partial</option>
                <option value="disbursed">Disbursed</option>
                <option value="held">Held</option>
              </select>
            </div>
            <Input
              placeholder="Disbursement / committee notes"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
            />
            <Button
              size="sm"
              disabled={!invAppId || invMutation.isPending}
              onClick={() => invMutation.mutate()}
            >
              Save Investment Record
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
