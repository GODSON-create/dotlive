import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileUp,
  Layers,
  Loader2,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { PackageValuationBreakdown } from "@/components/dot-build/PackageValuationBreakdown";
import { PageHeader, StatusIndicator } from "@/components/dot/DotPrimitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { uploadDocument } from "@/lib/upload";
import { capturePhotoAsFile, isNativeCapacitorRuntime } from "@/lib/mobile/capacitor";
import {
  BUILDER_EXPERIENCE_OPTIONS,
  BUILDER_ROLE_OPTIONS,
  BUILDER_SKILL_OPTIONS,
  DOT_BUILD_COUNTRIES,
  DOT_BUILD_ENTRY_ROUTES,
  DOT_BUILD_INDUSTRIES,
  type BuilderExperienceLevel,
  type DotBuildEntryRoute,
  type DotBuildRole,
} from "@/lib/dot-build-waitlist";
import {
  RESOURCE_CATALOG_META,
  SPRINT_PHASES,
  computeApplicationFeeRequirement,
  type DeliverableType,
  type SprintPhaseKey,
  type TechnicalStatus,
} from "@/lib/dot-build-programme";
import {
  getMyDotBuildWorkspaceFn,
  listDotBuildMatchingFeedFn,
  proposeTeamMatchFn,
  recordApplicationPaymentIntentFn,
  respondToTeamMatchFn,
  upsertCohortDeliverableFn,
  upsertMyDotBuildApplicationFn,
  upsertMyDotBuildProfileFn,
} from "@/lib/dot-build-programme.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dot-build-programme")({
  head: () => ({
    meta: [
      { title: "DOT BUILD 2027 Workspace — BUILD" },
      {
        name: "description",
        content:
          "Manage your DOT BUILD 2027 builder profile, official application, team matching, 90-day sprint deliverables, $100,000 package entitlements, and evaluations.",
      },
    ],
  }),
  component: DotBuildProgrammeWorkspace,
});

function entitlementTone(status: string): "emerald" | "gold" | "neutral" | "destructive" {
  if (status === "activated" || status === "delivered") return "emerald";
  if (status === "allocated" || status === "promised") return "gold";
  if (status === "suspended" || status === "revoked") return "destructive";
  return "neutral";
}

function DotBuildProgrammeWorkspace() {
  const { user, profile } = useAuth();
  const qc = useQueryClient();

  const loadWorkspace = useServerFn(getMyDotBuildWorkspaceFn);
  const loadMatching = useServerFn(listDotBuildMatchingFeedFn);
  const saveProfile = useServerFn(upsertMyDotBuildProfileFn);
  const saveApp = useServerFn(upsertMyDotBuildApplicationFn);
  const recordPayment = useServerFn(recordApplicationPaymentIntentFn);
  const proposeMatch = useServerFn(proposeTeamMatchFn);
  const respondMatch = useServerFn(respondToTeamMatchFn);
  const saveDeliverable = useServerFn(upsertCohortDeliverableFn);

  const workspace = useQuery({
    queryKey: ["dot-build-my-workspace", user?.id],
    enabled: Boolean(user),
    queryFn: () => loadWorkspace(),
  });

  const matchingFeed = useQuery({
    queryKey: ["dot-build-matching-feed", user?.id],
    enabled: Boolean(user),
    queryFn: () => loadMatching(),
  });

  // Builder profile form state
  const [entryRoute, setEntryRoute] = useState<DotBuildEntryRoute>("existing_venture");
  const [primaryRole, setPrimaryRole] = useState<DotBuildRole>("founder");
  const [experienceLevel, setExperienceLevel] = useState<BuilderExperienceLevel>("mid_level");
  const [availabilityHours, setAvailabilityHours] = useState<number>(20);
  const [skills, setSkills] = useState<string[]>([]);
  const [targetIndustry, setTargetIndustry] = useState<string>(DOT_BUILD_INDUSTRIES[0]);
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [bioSummary, setBioSummary] = useState("");
  const [matchingOptIn, setMatchingOptIn] = useState(true);

  // Official application state
  const [linkedVentureId, setLinkedVentureId] = useState<string>("");
  const [ventureName, setVentureName] = useState("");
  const [appCountry, setAppCountry] = useState("Nigeria");
  const [problemStatement, setProblemStatement] = useState("");
  const [currentProcess, setCurrentProcess] = useState("");
  const [proposedAiSolution, setProposedAiSolution] = useState("");
  const [targetImpact, setTargetImpact] = useState("");
  const [businessModel, setBusinessModel] = useState("");
  const [technicalStatus, setTechnicalStatus] = useState<
    "concept" | "architecture" | "prototype" | "mvp" | "pilot" | "production"
  >("prototype");
  const [openRolesText, setOpenRolesText] = useState("");
  const [seekingBuilders, setSeekingBuilders] = useState(true);

  // Separate fee payment record state
  const [payCurrency, setPayCurrency] = useState<"NGN" | "USD">("NGN");
  const [payChannel, setPayChannel] = useState<"paystack" | "bank_transfer" | "invoice">("invoice");
  const [payReference, setPayReference] = useState("");

  // Team matching consent acknowledgment
  const [equityAck, setEquityAck] = useState(false);
  const [matchRoleInput, setMatchRoleInput] = useState("AI / Full-Stack Builder");
  const [matchMessage, setMatchMessage] = useState("");

  // 90-day deliverable state
  const [sprintPhase, setSprintPhase] = useState<SprintPhaseKey>("days_1_30");
  const [deliverableType, setDeliverableType] = useState<
    | "milestone"
    | "task"
    | "progress_report"
    | "expert_session"
    | "pilot_evidence"
    | "dossier_submission"
  >("milestone");
  const [delivTitle, setDelivTitle] = useState("");
  const [delivDesc, setDelivDesc] = useState("");
  const [delivEvidenceUrl, setDelivEvidenceUrl] = useState("");
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  // Hydrate forms from persisted workspace state once loaded
  useEffect(() => {
    const bp = workspace.data?.builderProfile;
    const wl = workspace.data?.waitlistEntry;
    const app = workspace.data?.primaryApplication;

    if (bp) {
      setEntryRoute(bp.entry_route ?? "existing_venture");
      setPrimaryRole(bp.primary_role ?? "founder");
      setExperienceLevel(bp.experience_level ?? "mid_level");
      setAvailabilityHours(bp.availability_hours_per_week ?? 20);
      setSkills(Array.isArray(bp.skills) ? bp.skills : []);
      if (Array.isArray(bp.target_industries) && bp.target_industries[0]) {
        setTargetIndustry(bp.target_industries[0]);
      }
      setPortfolioUrl(bp.portfolio_url ?? "");
      setBioSummary(bp.bio_summary ?? "");
      setMatchingOptIn(Boolean(bp.matching_opt_in));
    } else if (wl) {
      setEntryRoute(wl.entry_route ?? "existing_venture");
      setPrimaryRole(wl.builder_role ?? "founder");
      if (wl.experience_level) setExperienceLevel(wl.experience_level);
      if (wl.weekly_availability_hours) setAvailabilityHours(wl.weekly_availability_hours);
      if (Array.isArray(wl.skills)) setSkills(wl.skills);
      if (wl.industry) setTargetIndustry(wl.industry);
      if (wl.country) setAppCountry(wl.country);
      if (wl.venture_name) setVentureName(wl.venture_name);
      if (wl.problem_and_solution) setProblemStatement(wl.problem_and_solution);
    }

    if (app) {
      setLinkedVentureId(app.venture_id ?? "");
      setVentureName(app.venture_name ?? "");
      setAppCountry(app.country ?? "Nigeria");
      setProblemStatement(app.problem_statement ?? "");
      setCurrentProcess(app.current_operational_process ?? "");
      setProposedAiSolution(app.proposed_ai_solution ?? "");
      setTargetImpact(app.target_impact_metrics ?? "");
      setBusinessModel(app.business_model ?? "");
      setTechnicalStatus(app.technical_status ?? "prototype");
      setOpenRolesText(
        Array.isArray(app.open_roles_needed) ? app.open_roles_needed.join(", ") : "",
      );
      setSeekingBuilders(Boolean(app.seeking_builders));
      setPayCurrency(app.country?.toLowerCase() === "nigeria" ? "NGN" : "USD");
    }
  }, [workspace.data]);

  const profileMutation = useMutation({
    mutationFn: () =>
      saveProfile({
        data: {
          entryRoute,
          primaryRole,
          skills,
          interests: [],
          targetIndustries: [targetIndustry],
          experienceLevel,
          availabilityHoursPerWeek: availabilityHours,
          portfolioUrl,
          bioSummary,
          matchingOptIn,
        },
      }),
    onSuccess: () => {
      toast.success("DOT BUILD 2027 builder profile saved.");
      qc.invalidateQueries({ queryKey: ["dot-build-my-workspace"] });
      qc.invalidateQueries({ queryKey: ["dot-build-matching-feed"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save profile"),
  });

  const applicationMutation = useMutation({
    mutationFn: (submitNow: boolean) =>
      saveApp({
        data: {
          applicationId: workspace.data?.primaryApplication?.id,
          entryRoute,
          ventureId: linkedVentureId || null,
          ventureName,
          industry: targetIndustry,
          country: appCountry,
          problemStatement,
          currentOperationalProcess: currentProcess,
          proposedAiSolution,
          targetImpactMetrics: targetImpact,
          businessModel,
          technicalStatus,
          teamMembers: [],
          openRolesNeeded: openRolesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          seekingBuilders,
          evidenceLinks: [],
          submitNow,
        },
      }),
    onSuccess: (res, submitNow) => {
      toast.success(
        submitNow
          ? res.feeRule.feeRequired
            ? "Application submitted — complete the separate venture application fee step below."
            : "Application submitted for human review (free contributor-matching route)."
          : "Application draft saved.",
      );
      qc.invalidateQueries({ queryKey: ["dot-build-my-workspace"] });
      qc.invalidateQueries({ queryKey: ["dot-build-matching-feed"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not save application"),
  });

  const paymentMutation = useMutation({
    mutationFn: () => {
      const appId = workspace.data?.primaryApplication?.id;
      if (!appId) throw new Error("Save or submit your application first.");
      return recordPayment({
        data: {
          applicationId: appId,
          currency: payCurrency,
          paymentChannel: payChannel,
          providerReference: payReference.trim() || undefined,
        },
      });
    },
    onSuccess: () => {
      toast.success("Separate venture application fee record updated.");
      setPayReference("");
      qc.invalidateQueries({ queryKey: ["dot-build-my-workspace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not update fee record"),
  });

  const proposeMatchMutation = useMutation({
    mutationFn: (params: { applicationId: string; builderUserId: string }) =>
      proposeMatch({
        data: {
          applicationId: params.applicationId,
          builderUserId: params.builderUserId,
          proposedRole: matchRoleInput.trim() || "Builder Contributor",
          message: matchMessage.trim(),
          equityNoticeAcknowledged: equityAck,
        },
      }),
    onSuccess: () => {
      toast.success("Match request sent. Team formation completes only on mutual consent.");
      setMatchMessage("");
      qc.invalidateQueries({ queryKey: ["dot-build-my-workspace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not send match request"),
  });

  const respondMatchMutation = useMutation({
    mutationFn: (params: { matchId: string; decision: "accepted" | "declined" }) =>
      respondMatch({
        data: {
          matchId: params.matchId,
          decision: params.decision,
          equityNoticeAcknowledged: equityAck,
        },
      }),
    onSuccess: (res) => {
      toast.success(
        res.match.status === "matched"
          ? "Mutual consent confirmed — team match completed!"
          : "Match response recorded.",
      );
      qc.invalidateQueries({ queryKey: ["dot-build-my-workspace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not update match response"),
  });

  const deliverableMutation = useMutation({
    mutationFn: (status: "in_progress" | "submitted") =>
      saveDeliverable({
        data: {
          applicationId: workspace.data?.primaryApplication?.id ?? null,
          ventureId: linkedVentureId || workspace.data?.builderProfile?.assigned_venture_id || null,
          sprintPhase,
          deliverableType,
          title: delivTitle,
          description: delivDesc,
          evidenceUrl: delivEvidenceUrl,
          status,
        },
      }),
    onSuccess: () => {
      toast.success("90-day cohort deliverable recorded.");
      setDelivTitle("");
      setDelivDesc("");
      setDelivEvidenceUrl("");
      qc.invalidateQueries({ queryKey: ["dot-build-my-workspace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not record deliverable"),
  });

  async function handleEvidenceFileUpload(file: File | undefined) {
    if (!file || !user) return;
    setUploadingEvidence(true);
    try {
      const storagePath = await uploadDocument(user.id, "dot-build-2027", file);
      setDelivEvidenceUrl(`storage://documents/${storagePath}`);
      toast.success("Evidence file uploaded to DOT secure documents storage.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "File upload failed.");
    } finally {
      setUploadingEvidence(false);
    }
  }

  function toggleSkill(skill: string) {
    setSkills((prev) =>
      prev.includes(skill)
        ? prev.filter((s) => s !== skill)
        : prev.length < 8
          ? [...prev, skill]
          : prev,
    );
  }

  const feeRule = computeApplicationFeeRequirement(entryRoute, appCountry);
  const data = workspace.data;
  const primaryApp = data?.primaryApplication;

  return (
    <AppShell>
      <PageHeader
        eyebrow="DOT BUILD 2027 · Operating Workspace"
        title="DOT BUILD 2027"
        description="Your unified programme hub for applications, skills-based mutual-consent team matching, 90-day sprint execution, $100,000 package entitlements, and human evaluations."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/scholarship">
                Programme Overview <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
            <Button variant="default" size="sm" asChild>
              <Link to="/build">
                Canonical Ventures <Layers className="size-3.5" />
              </Link>
            </Button>
          </div>
        }
      />

      {workspace.isLoading ? (
        <div className="mt-10 flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 size-5 animate-spin text-primary" />
          Loading your DOT BUILD 2027 programme workspace…
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {data && !data.schemaReady && (
            <div className="flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold/10 p-4 text-xs leading-relaxed text-foreground">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-gold" />
              <div>
                <p className="font-semibold">Migration 0013 Pending Deployment</p>
                <p className="mt-0.5 text-muted-foreground">
                  DOT BUILD 2027 operating tables (
                  <code>0013_dot_build_2027_operating_infrastructure.sql</code>) are staged in the
                  repository and awaiting explicit approval to deploy to live Supabase. The
                  configurable $100,000 package ledger and waitlist remain readable below.
                </p>
              </div>
            </div>
          )}

          {/* Top Status Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Waitlist Status
              </p>
              <p className="mt-1 font-display text-lg font-bold text-foreground">
                {data?.waitlistEntry ? data.waitlistEntry.reference_code : "Not linked yet"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {data?.waitlistEntry
                  ? `Status: ${data.waitlistEntry.status}`
                  : "Register via /scholarship or save profile below"}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Application &amp; Route
              </p>
              <p className="mt-1 font-display text-lg font-bold text-foreground">
                {primaryApp ? primaryApp.application_code : "Not submitted"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {primaryApp
                  ? `${primaryApp.status.replace(/_/g, " ")} · ${primaryApp.entry_route === "individual_builder" ? "Route B (Free Pool)" : "Route A (Venture)"}`
                  : "Complete Route A or Route B below"}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Admission Status
              </p>
              <div className="mt-1.5">
                <StatusIndicator
                  label={data?.builderProfile?.admission_status ?? "pending"}
                  tone={
                    data?.builderProfile?.admission_status === "admitted"
                      ? "emerald"
                      : data?.builderProfile?.admission_status === "declined"
                        ? "destructive"
                        : "gold"
                  }
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Programme stage:{" "}
                {(data?.builderProfile?.programme_status ?? "pre_cohort").replace(/_/g, " ")}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-bento-dark p-4 text-bento-dark-fg">
              <p className="font-mono text-[10px] uppercase tracking-wider text-gold">
                Active Entitlements
              </p>
              <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">
                {(data?.entitlements ?? []).length} tracked
              </p>
              <p className="mt-0.5 text-xs text-white/70">
                GRIOT AI: {data?.griotEnabled ? "Platform active" : "Staged · Entitlement tracked"}
              </p>
            </div>
          </div>

          <Tabs defaultValue="application" className="space-y-5">
            <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto border-b border-border bg-transparent p-0 pb-2.5">
              <TabsTrigger value="application">Profile &amp; Application</TabsTrigger>
              <TabsTrigger value="matching">Team Matching</TabsTrigger>
              <TabsTrigger value="sprint">90-Day Workspace</TabsTrigger>
              <TabsTrigger value="package">$100K Package &amp; Entitlements</TabsTrigger>
              <TabsTrigger value="evaluations">Evaluations &amp; Investment</TabsTrigger>
            </TabsList>

            {/* ================= TAB 1: PROFILE & APPLICATION ================= */}
            <TabsContent value="application" className="space-y-6">
              {/* Builder Profile Card */}
              <section className="rounded-[24px] border border-border bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-foreground">
                      Individual Builder Programme Profile
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Connected to your single DOT identity ({profile?.dot_id ?? user?.email}).
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => profileMutation.mutate()}
                    disabled={profileMutation.isPending}
                  >
                    {profileMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                    Save Builder Profile
                  </Button>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Entry Route</Label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {DOT_BUILD_ENTRY_ROUTES.map((r) => (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => setEntryRoute(r.value)}
                          className={cn(
                            "rounded-xl border p-3 text-left text-xs transition-colors",
                            entryRoute === r.value
                              ? "border-primary bg-primary/10 font-semibold text-foreground"
                              : "border-border bg-surface-elevated/40 text-muted-foreground",
                          )}
                        >
                          <p className="font-mono text-[10px] text-primary">{r.code}</p>
                          <p className="mt-0.5">{r.shortLabel}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Builder Role</Label>
                      <select
                        value={primaryRole}
                        onChange={(e) => setPrimaryRole(e.target.value as DotBuildRole)}
                        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                      >
                        {BUILDER_ROLE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Experience</Label>
                      <select
                        value={experienceLevel}
                        onChange={(e) =>
                          setExperienceLevel(e.target.value as BuilderExperienceLevel)
                        }
                        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                      >
                        {BUILDER_EXPERIENCE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Target Industry</Label>
                    <select
                      value={targetIndustry}
                      onChange={(e) => setTargetIndustry(e.target.value)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      {DOT_BUILD_INDUSTRIES.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Weekly Hours</Label>
                      <Input
                        type="number"
                        min={5}
                        max={80}
                        value={availabilityHours}
                        onChange={(e) => setAvailabilityHours(Number(e.target.value) || 20)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Portfolio / GitHub URL</Label>
                      <Input
                        placeholder="https://…"
                        value={portfolioUrl}
                        onChange={(e) => setPortfolioUrl(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <Label>Core Skills (select up to 8 for skills-based team matching)</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {BUILDER_SKILL_OPTIONS.map((skill) => {
                      const active = skills.includes(skill);
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => toggleSkill(skill)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs",
                            active
                              ? "border-primary bg-primary text-primary-foreground font-semibold"
                              : "border-border bg-surface-elevated/40 text-foreground",
                          )}
                        >
                          {active && <Check className="size-3" />}
                          {skill}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <Label>Builder Bio &amp; Operational Experience</Label>
                  <Textarea
                    rows={2}
                    placeholder="Summarize technical systems shipped or operational domain expertise…"
                    value={bioSummary}
                    onChange={(e) => setBioSummary(e.target.value)}
                  />
                </div>

                <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={matchingOptIn}
                    onChange={(e) => setMatchingOptIn(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  <span>
                    Make my skills &amp; industry focus discoverable to vetted DOT BUILD 2027 teams
                    for mutual-consent matching (contact details remain private).
                  </span>
                </label>
              </section>

              {/* Official Application Card */}
              <section className="rounded-[24px] border border-border bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-foreground">
                      Official DOT BUILD 2027 Application
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Link an existing canonical DOT Venture record or draft your operational AI
                      proposal.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => applicationMutation.mutate(false)}
                      disabled={applicationMutation.isPending}
                    >
                      Save Draft
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => applicationMutation.mutate(true)}
                      disabled={applicationMutation.isPending}
                    >
                      {applicationMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                      Submit Application
                    </Button>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Link Existing DOT Venture (recommended)</Label>
                    <select
                      value={linkedVentureId}
                      onChange={(e) => {
                        setLinkedVentureId(e.target.value);
                        const v = (data?.myVentures ?? []).find((x) => x.id === e.target.value);
                        if (v && !ventureName) setVentureName(v.name);
                      }}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      <option value="">No linked venture yet</option>
                      {(data?.myVentures ?? []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.sector})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Venture / Project Name</Label>
                    <Input
                      placeholder="e.g. GridPulse Automation"
                      value={ventureName}
                      onChange={(e) => setVentureName(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Country</Label>
                    <select
                      value={appCountry}
                      onChange={(e) => {
                        setAppCountry(e.target.value);
                        setPayCurrency(e.target.value === "Nigeria" ? "NGN" : "USD");
                      }}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      {DOT_BUILD_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Operational Industry Problem (min 20 chars) *</Label>
                    <Textarea
                      rows={3}
                      placeholder="What specific industry workflow is broken, manual, slow, or costly today?"
                      value={problemStatement}
                      onChange={(e) => setProblemStatement(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Proposed AI-Enabled Solution (min 20 chars) *</Label>
                    <Textarea
                      rows={3}
                      placeholder="How does your product automate or measurably improve the operational workflow?"
                      value={proposedAiSolution}
                      onChange={(e) => setProposedAiSolution(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Current Operational Process</Label>
                    <Textarea
                      rows={2}
                      placeholder="Describe how teams currently handle this workflow manually or with legacy tools…"
                      value={currentProcess}
                      onChange={(e) => setCurrentProcess(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Measurable Target Impact Metrics</Label>
                    <Textarea
                      rows={2}
                      placeholder="e.g. Cuts customs document clearance time from 48 hrs to 2 hrs…"
                      value={targetImpact}
                      onChange={(e) => setTargetImpact(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <Label>Business Model &amp; Commercialisation Path</Label>
                    <Textarea
                      rows={2}
                      placeholder="Who pays, pricing structure, and initial pilot path…"
                      value={businessModel}
                      onChange={(e) => setBusinessModel(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Technical Development Status</Label>
                    <select
                      value={technicalStatus}
                      onChange={(e) => setTechnicalStatus(e.target.value as TechnicalStatus)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      <option value="concept">Concept / Problem Validation</option>
                      <option value="architecture">Technical Architecture</option>
                      <option value="prototype">Working Prototype</option>
                      <option value="mvp">Live MVP</option>
                      <option value="pilot">Active Operational Pilot</option>
                      <option value="production">Production Deployment</option>
                    </select>
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <Label>Complementary Builder Skills Needed (comma-separated)</Label>
                    <Input
                      placeholder="e.g. AI & LLM Systems, Industrial IoT & Hardware, B2B Sales"
                      value={openRolesText}
                      onChange={(e) => setOpenRolesText(e.target.value)}
                    />
                  </div>
                </div>

                <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={seekingBuilders}
                    onChange={(e) => setSeekingBuilders(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  <span>
                    List open roles in DOT BUILD 2027 Team Matching so vetted individual builders
                    can request to join (mutual consent required).
                  </span>
                </label>

                {/* Separate Application Fee Module */}
                <div className="mt-6 rounded-2xl border border-white/10 bg-bento-dark p-5 text-bento-dark-fg">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-gold">
                        <CreditCard className="size-3.5" />
                        Separate Venture Application Fee Record
                      </p>
                      <p className="font-display text-lg font-bold text-white">
                        {feeRule.amountDisplay}
                      </p>
                      <p className="max-w-xl text-xs text-white/75">{feeRule.scopeNote}</p>
                    </div>
                    {data?.payment && (
                      <StatusIndicator
                        label={`Payment: ${data.payment.status}`}
                        tone={
                          data.payment.status === "paid" || data.payment.status === "waived"
                            ? "emerald"
                            : "gold"
                        }
                      />
                    )}
                  </div>

                  {feeRule.feeRequired && primaryApp && (
                    <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-4">
                      <select
                        value={payCurrency}
                        onChange={(e) => setPayCurrency(e.target.value as "NGN" | "USD")}
                        className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white"
                      >
                        <option value="NGN" className="text-black">
                          NGN · ₦300,000
                        </option>
                        <option value="USD" className="text-black">
                          USD · $200
                        </option>
                      </select>
                      <select
                        value={payChannel}
                        onChange={(e) =>
                          setPayChannel(e.target.value as "paystack" | "bank_transfer" | "invoice")
                        }
                        className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white"
                      >
                        <option value="invoice" className="text-black">
                          Official Invoice
                        </option>
                        <option value="bank_transfer" className="text-black">
                          Bank Transfer Reference
                        </option>
                        <option value="paystack" className="text-black">
                          Paystack Reference
                        </option>
                      </select>
                      <Input
                        placeholder="Payment / transfer reference"
                        value={payReference}
                        onChange={(e) => setPayReference(e.target.value)}
                        className="h-10 border-white/15 bg-white/5 text-xs text-white placeholder:text-white/45"
                      />
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => paymentMutation.mutate()}
                        disabled={paymentMutation.isPending}
                      >
                        Record Fee Reference
                      </Button>
                    </div>
                  )}
                </div>
              </section>
            </TabsContent>

            {/* ================= TAB 2: MUTUAL-CONSENT TEAM MATCHING ================= */}
            <TabsContent value="matching" className="space-y-6">
              <div className="rounded-2xl border border-gold/35 bg-gold/10 p-4 text-xs leading-relaxed text-foreground">
                <p className="font-semibold">Mutual Consent &amp; Ownership Boundary</p>
                <p className="mt-1 text-muted-foreground">
                  Team matching requires explicit consent from both the individual builder and the
                  venture team lead. Team formation through DOT does <strong>not</strong>{" "}
                  automatically confer founder status, equity, or ownership rights.
                </p>
                <label className="mt-3 flex cursor-pointer items-center gap-2 font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={equityAck}
                    onChange={(e) => setEquityAck(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  <span>
                    I acknowledge that team matching requires mutual consent and does not
                    automatically grant founder status, equity, or ownership rights.
                  </span>
                </label>
              </div>

              {/* Active / Incoming Match Requests */}
              <section className="space-y-3 rounded-[24px] border border-border bg-card p-5">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Your Team Match Requests ({(data?.teamMatches ?? []).length})
                </h2>
                {(data?.teamMatches ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No active team match requests yet. Browse compatible venture teams or individual
                    builders below.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {(data?.teamMatches ?? []).map((m) => {
                      const isBuilder = m.builder_user_id === user?.id;
                      const myConsent = isBuilder ? m.builder_consent : m.team_lead_consent;
                      const canRespond =
                        myConsent === "pending" &&
                        !["matched", "declined", "withdrawn"].includes(m.status);
                      return (
                        <div
                          key={m.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface-elevated/40 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm font-bold text-foreground">
                                {m.proposed_role}
                              </span>
                              <StatusIndicator
                                label={m.status.replace(/_/g, " ")}
                                tone={
                                  m.status === "matched"
                                    ? "emerald"
                                    : m.status === "declined"
                                      ? "destructive"
                                      : "gold"
                                }
                              />
                              <span className="font-mono text-[11px] text-primary">
                                Match {m.match_score}%
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Builder consent: <strong>{m.builder_consent}</strong> · Team Lead
                              consent: <strong>{m.team_lead_consent}</strong>
                            </p>
                            {m.message && (
                              <p className="text-xs italic text-muted-foreground">
                                &ldquo;{m.message}&rdquo;
                              </p>
                            )}
                          </div>

                          {canRespond && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                disabled={!equityAck || respondMatchMutation.isPending}
                                onClick={() =>
                                  respondMatchMutation.mutate({
                                    matchId: m.id,
                                    decision: "accepted",
                                  })
                                }
                              >
                                <CheckCircle2 className="size-3.5" /> Accept
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={respondMatchMutation.isPending}
                                onClick={() =>
                                  respondMatchMutation.mutate({
                                    matchId: m.id,
                                    decision: "declined",
                                  })
                                }
                              >
                                <XCircle className="size-3.5" /> Decline
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {matchingFeed.data?.restricted && (
                <div className="rounded-2xl border border-border bg-card p-5 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">
                    Save your Builder Profile or Venture Application to unlock Team Matching
                  </p>
                  <p className="mt-1">
                    The DOT BUILD 2027 matching directory is restricted to registered cohort
                    participants and programme reviewers to protect builder privacy.
                  </p>
                </div>
              )}

              {/* Proposal inputs + Discovery Grids */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Proposed Role When Requesting Match</Label>
                  <Input
                    value={matchRoleInput}
                    onChange={(e) => setMatchRoleInput(e.target.value)}
                    placeholder="e.g. AI Systems Engineer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Short Intro Note (optional)</Label>
                  <Input
                    value={matchMessage}
                    onChange={(e) => setMatchMessage(e.target.value)}
                    placeholder="Relevant experience & weekly availability…"
                  />
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Open Ventures for Route B Individual Builders */}
                <section className="space-y-3 rounded-[24px] border border-border bg-card p-5">
                  <div className="flex items-center gap-2">
                    <Layers className="size-4 text-primary" />
                    <h3 className="font-display text-base font-bold">
                      Open Venture Teams Seeking Skills
                    </h3>
                  </div>
                  {(matchingFeed.data?.openVentures ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No open venture teams seeking builders right now.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {(matchingFeed.data?.openVentures ?? []).map((v) => (
                        <div
                          key={v.id}
                          className="rounded-2xl border border-border bg-surface-elevated/35 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-display text-sm font-bold text-foreground">
                              {v.venture_name || v.application_code}
                            </p>
                            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-primary">
                              {v.match_score}% match
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {v.industry} · {v.country} · Lead: {v.lead_name}
                          </p>
                          <p className="line-clamp-2 text-xs text-foreground/85">
                            {v.problem_statement}
                          </p>
                          {Array.isArray(v.open_roles_needed) && v.open_roles_needed.length > 0 && (
                            <p className="font-mono text-[11px] text-gold">
                              Seeking: {v.open_roles_needed.join(", ")}
                            </p>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!equityAck || !user || proposeMatchMutation.isPending}
                            onClick={() =>
                              proposeMatchMutation.mutate({
                                applicationId: v.id,
                                builderUserId: user!.id,
                              })
                            }
                          >
                            Express Interest to Join
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Available Individual Builders for Route A Venture Leads */}
                <section className="space-y-3 rounded-[24px] border border-border bg-card p-5">
                  <div className="flex items-center gap-2">
                    <Users className="size-4 text-gold" />
                    <h3 className="font-display text-base font-bold">
                      Individual Builders in Matching Pool
                    </h3>
                  </div>
                  {(matchingFeed.data?.availableBuilders ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No individual builders currently open for matching.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {(matchingFeed.data?.availableBuilders ?? []).map((b) => (
                        <div
                          key={b.id}
                          className="rounded-2xl border border-border bg-surface-elevated/35 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-display text-sm font-bold text-foreground">
                              {b.display_name}
                            </p>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {b.availability_hours_per_week} hrs/wk
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {b.primary_role.replace(/_/g, " ")} ·{" "}
                            {(b.target_industries ?? []).join(", ")}
                          </p>
                          {Array.isArray(b.skills) && b.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {b.skills.map((s: string) => (
                                <span
                                  key={s}
                                  className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px]"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!equityAck || !primaryApp || proposeMatchMutation.isPending}
                            onClick={() => {
                              if (!primaryApp) return;
                              proposeMatchMutation.mutate({
                                applicationId: primaryApp.id,
                                builderUserId: b.user_id,
                              });
                            }}
                          >
                            {primaryApp
                              ? "Invite Builder to Venture Team"
                              : "Save Venture Application to Invite"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </TabsContent>

            {/* ================= TAB 3: 90-DAY WORKSPACE ================= */}
            <TabsContent value="sprint" className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                {SPRINT_PHASES.map((phase) => {
                  const count = (data?.deliverables ?? []).filter(
                    (d) => d.sprint_phase === phase.key,
                  ).length;
                  const active = sprintPhase === phase.key;
                  return (
                    <button
                      key={phase.key}
                      type="button"
                      onClick={() => setSprintPhase(phase.key)}
                      className={cn(
                        "rounded-2xl border p-4 text-left transition-all",
                        active
                          ? "border-primary bg-primary/10"
                          : "border-border bg-card hover:border-foreground/25",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-primary">
                          {phase.shortLabel}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {count} logged
                        </span>
                      </div>
                      <p className="mt-1 font-display text-sm font-bold text-foreground">
                        {phase.label}
                      </p>
                      <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                        {phase.goals.map((g) => (
                          <li key={g}>• {g}</li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>

              {/* Log New Deliverable / Evidence */}
              <section className="rounded-[24px] border border-border bg-card p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Record Milestone, Progress Report, or Evidence
                </h2>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Sprint Window</Label>
                    <select
                      value={sprintPhase}
                      onChange={(e) => setSprintPhase(e.target.value as SprintPhaseKey)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      {SPRINT_PHASES.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Record Type</Label>
                    <select
                      value={deliverableType}
                      onChange={(e) => setDeliverableType(e.target.value as DeliverableType)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      <option value="milestone">Milestone</option>
                      <option value="task">Execution Task</option>
                      <option value="progress_report">Weekly Progress Report</option>
                      <option value="expert_session">Industry Expert Session</option>
                      <option value="pilot_evidence">Pilot / Operational Evidence</option>
                      <option value="dossier_submission">Venture Dossier Submission</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Deliverable Title *</Label>
                    <Input
                      placeholder="e.g. Refinery pump anomaly detection pilot report"
                      value={delivTitle}
                      onChange={(e) => setDelivTitle(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Technical &amp; Operational Evidence Notes *</Label>
                  <Textarea
                    rows={3}
                    placeholder="Document measurable time/cost/output results, stakeholder interviews, or technical milestones achieved…"
                    value={delivDesc}
                    onChange={(e) => setDelivDesc(e.target.value)}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Evidence URL (optional)</Label>
                    <Input
                      placeholder="https://… or upload file →"
                      value={delivEvidenceUrl}
                      onChange={(e) => setDelivEvidenceUrl(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Upload Evidence Document (PDF, Slides, Image)</Label>
                    <div className="flex gap-2">
                      <label className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-elevated/40 px-3 text-xs font-medium text-foreground hover:border-primary">
                        {uploadingEvidence ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <FileUp className="size-4 text-primary" />
                        )}
                        <span>{uploadingEvidence ? "Uploading…" : "Choose file from device"}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                          className="sr-only"
                          onChange={(e) => handleEvidenceFileUpload(e.target.files?.[0])}
                        />
                      </label>
                      {isNativeCapacitorRuntime() && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={uploadingEvidence}
                          onClick={async () => {
                            const captured = await capturePhotoAsFile();
                            if (captured) await handleEvidenceFileUpload(captured);
                          }}
                        >
                          Camera
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={deliverableMutation.isPending}
                    onClick={() => deliverableMutation.mutate("in_progress")}
                  >
                    <Plus className="size-3.5" /> Save In Progress
                  </Button>
                  <Button
                    size="sm"
                    disabled={deliverableMutation.isPending}
                    onClick={() => deliverableMutation.mutate("submitted")}
                  >
                    <FileCheck2 className="size-3.5" /> Submit for Review
                  </Button>
                </div>
              </section>

              {/* Logged Deliverables */}
              <section className="space-y-3 rounded-[24px] border border-border bg-card p-5">
                <h3 className="font-display text-base font-bold">
                  Submission History ({(data?.deliverables ?? []).length})
                </h3>
                {(data?.deliverables ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No 90-day deliverables logged yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(data?.deliverables ?? []).map((d) => (
                      <div
                        key={d.id}
                        className="rounded-xl border border-border bg-surface-elevated/30 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-display text-sm font-bold text-foreground">
                            {d.title}
                          </p>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] uppercase text-muted-foreground">
                              {d.sprint_phase.replace(/_/g, " ")} ·{" "}
                              {d.deliverable_type.replace(/_/g, " ")}
                            </span>
                            <StatusIndicator
                              label={d.status.replace(/_/g, " ")}
                              tone={
                                d.status === "approved"
                                  ? "emerald"
                                  : d.status === "revision_requested"
                                    ? "destructive"
                                    : "gold"
                              }
                            />
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{d.description}</p>
                        {d.reviewer_notes && (
                          <p className="mt-2 rounded-lg border border-primary/25 bg-primary/5 p-2 text-xs text-foreground">
                            <strong>Reviewer note:</strong> {d.reviewer_notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </TabsContent>

            {/* ================= TAB 4: $100K PACKAGE & ENTITLEMENTS ================= */}
            <TabsContent value="package" className="space-y-6">
              <section className="rounded-[24px] border border-border bg-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-foreground">
                      Your Resource Entitlements &amp; Delivery Ledger
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Tracks exact status from Promised → Allocated → Activated → Delivered.
                      Physical hub &amp; equipment allocations are strictly conditional.
                    </p>
                  </div>
                  <Package className="size-5 text-gold" />
                </div>

                {(data?.entitlements ?? []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                    Resource entitlements (DOT BUILD Education, GRIOT AI Premium, Google AI Pro,
                    Industry Experts, Avantage Support, and Visibility) are seeded automatically
                    once your admission is confirmed by human reviewers.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {(data?.entitlements ?? []).map((e) => {
                      const meta = RESOURCE_CATALOG_META[e.resource_type];
                      return (
                        <div
                          key={e.id}
                          className="rounded-2xl border border-border bg-surface-elevated/35 p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-display text-sm font-bold text-foreground">
                              {meta?.label ?? e.resource_type}
                            </p>
                            <StatusIndicator label={e.status} tone={entitlementTone(e.status)} />
                          </div>
                          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            {e.benefit_type.replace(/_/g, " ")} ·{" "}
                            {e.duration_label || meta?.defaultDuration}
                          </p>
                          {e.allocation_notes && (
                            <p className="text-xs text-muted-foreground">{e.allocation_notes}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <PackageValuationBreakdown components={data?.packageComponents ?? []} compact />
            </TabsContent>

            {/* ================= TAB 5: EVALUATIONS & INVESTMENT ================= */}
            <TabsContent value="evaluations" className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-[24px] border border-border bg-card p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-5 text-primary" />
                    <h2 className="font-display text-lg font-bold">Human Reviewer Evaluations</h2>
                  </div>
                  {(data?.evaluations ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No human evaluations recorded yet. All admission, sprint, and final investment
                      assessments are conducted by human reviewers.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {(data?.evaluations ?? []).map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-2xl border border-border bg-surface-elevated/35 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold uppercase text-primary">
                              {ev.evaluation_stage.replace(/_/g, " ")}
                            </span>
                            <span className="font-display text-base font-extrabold text-foreground tabular-nums">
                              {ev.overall_score} / 100
                            </span>
                          </div>
                          <p className="text-xs text-foreground">{ev.feedback_summary}</p>
                          <p className="font-mono text-[10px] uppercase text-muted-foreground">
                            Recommendation: {ev.recommendation.replace(/_/g, " ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-[24px] border border-white/10 bg-bento-dark p-5 text-bento-dark-fg space-y-4">
                  <div className="flex items-center gap-2">
                    <Award className="size-5 text-gold" />
                    <h2 className="font-display text-lg font-bold text-white">
                      Seed Investment Consideration
                    </h2>
                  </div>
                  {!data?.investmentRecord ? (
                    <p className="text-xs leading-relaxed text-white/75">
                      Investment consideration opens after final venture evaluation. Seed investment
                      is selective based on readiness, evidence quality, and due diligence — never
                      an automatic admission entitlement.
                    </p>
                  ) : (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                          <p className="font-mono text-[10px] text-white/55">Readiness</p>
                          <p className="mt-0.5 font-semibold text-white">
                            {data.investmentRecord.readiness_status.replace(/_/g, " ")}
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                          <p className="font-mono text-[10px] text-white/55">Decision</p>
                          <p className="mt-0.5 font-semibold text-bento-volt">
                            {data.investmentRecord.decision_status.replace(/_/g, " ")}
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                          <p className="font-mono text-[10px] text-white/55">Agreement</p>
                          <p className="mt-0.5 font-semibold text-white">
                            {data.investmentRecord.agreement_status.replace(/_/g, " ")}
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                          <p className="font-mono text-[10px] text-white/55">Disbursement</p>
                          <p className="mt-0.5 font-semibold text-gold">
                            {data.investmentRecord.disbursement_status.replace(/_/g, " ")}
                          </p>
                        </div>
                      </div>
                      {data.investmentRecord.reviewer_feedback && (
                        <p className="text-white/80">{data.investmentRecord.reviewer_feedback}</p>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2 border-t border-white/10 pt-3 text-[11px] text-white/60">
                    <Sparkles className="size-3.5 text-gold" />
                    <span>
                      Formal agreements and disbursements are verified exclusively by human
                      investment reviewers.
                    </span>
                  </div>
                </section>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </AppShell>
  );
}
