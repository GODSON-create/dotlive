import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Circle,
  Compass,
  Edit3,
  Gauge,
  Layers,
  Plus,
  Sparkles,
  Wallet,
  AlertCircle,
  Briefcase,
} from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import {
  useAssessments,
  useFounderProfile,
  useMyMembership,
  useTransactions,
  useWallet,
} from "@/hooks/use-dot-data";
import { JOURNEY_STAGES, ROLE_LABELS, formatDot } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ProfileEditDialog } from "@/components/app/ProfileEditDialog";
import { ChallengeJourney } from "@/components/app/ChallengeJourney";
import { listMyVentures } from "@/lib/ventures.functions";
import { VENTURE_STATUS_META, type VentureLifecycleStatus } from "@/lib/ventures";
import {
  CardSkeleton,
  DarkHeroCard,
  MetricTile,
  RowSkeleton,
  SectionHeading,
  StatusIndicator,
} from "@/components/dot/DotPrimitives";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Home — DOT" },
      {
        name: "description",
        content: "Manage your ventures, AVA readiness, progression milestones, and wallet on DOT.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { profile, activeRole, roles, user } = useAuth();
  const [showEditProfile, setShowEditProfile] = useState(false);

  const wallet = useWallet();
  const balance = wallet.data ?? 0;
  const { data: founder } = useFounderProfile();
  const assessmentQuery = useAssessments();
  const assessments = assessmentQuery.data ?? [];
  const { data: membership } = useMyMembership();
  const activityQuery = useTransactions();

  const listVenturesFn = useServerFn(listMyVentures);
  const venturesQuery = useQuery({
    queryKey: ["my-ventures", user?.id],
    queryFn: () => listVenturesFn(),
    enabled: !!user,
  });

  const ventures = venturesQuery.data?.ventures ?? [];
  const primaryVenture = ventures[0] ?? null;
  const latestAssessment = assessments[assessments.length - 1];
  const avaScore = founder?.vantage_point ?? latestAssessment?.vantage_point ?? 0;
  const hasAssessment = assessments.length > 0;

  const rawStage = (primaryVenture?.stage || founder?.stage || "Assess") as string;
  const normalizedStage = rawStage === "Learn" ? "Build" : rawStage;
  const currentStageIndex = JOURNEY_STAGES.indexOf(
    normalizedStage as (typeof JOURNEY_STAGES)[number],
  );

  const isInvestorRole = activeRole === "investor" || activeRole === "capital_partner";
  const displayName = profile?.name?.split(" ")[0] || "Founder";
  const activeRoleLabel = activeRole ? ROLE_LABELS[activeRole] : "Workspace";

  return (
    <AppShell>
      {/* Specific upright greeting (#03, #09, #16) */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {activeRoleLabel}
            {membership?.communities
              ? ` · ${(membership.communities as { name: string }).name}`
              : ""}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Welcome back, {displayName}
          </h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowEditProfile(true)}
          className="h-10 shrink-0 rounded-full px-3.5"
        >
          <Edit3 className="size-4" strokeWidth={1.75} />
          <span className="hidden sm:inline">Edit profile</span>
        </Button>
      </div>

      {/* Enlarged Primary Workspace Feature (#07, Ref C Dark-Ink Hero) */}
      <div className="mt-6">
        {venturesQuery.isPending ? (
          <CardSkeleton />
        ) : isInvestorRole ? (
          <DarkHeroCard>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <StatusIndicator
                  label={activeRole === "capital_partner" ? "Capital Partner" : "Investor"}
                  tone="gold"
                />
                <h2 className="font-display text-xl font-semibold text-hero-ink-foreground sm:text-2xl">
                  Discover reviewed ventures on FINDR
                </h2>
                <p className="max-w-xl text-sm text-hero-ink-muted">
                  Review published venture profiles, track readiness progress, and prepare for
                  AURION-backed offerings and portfolio workflows.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="default" className="h-11 px-5" asChild>
                  <Link to="/findr">
                    <Compass className="size-4" strokeWidth={1.75} />
                    Open FINDR
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  className="h-11 border-white/15 bg-white/5 text-hero-ink-foreground hover:bg-white/10"
                  asChild
                >
                  <Link to="/invest">
                    <Briefcase className="size-4" strokeWidth={1.75} />
                    Invest workspace
                  </Link>
                </Button>
              </div>
            </div>
          </DarkHeroCard>
        ) : primaryVenture ? (
          <DarkHeroCard>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 space-y-2">
                <StatusIndicator
                  label={
                    VENTURE_STATUS_META[primaryVenture.lifecycle_status as VentureLifecycleStatus]
                      ?.label ?? primaryVenture.lifecycle_status
                  }
                  tone={
                    VENTURE_STATUS_META[primaryVenture.lifecycle_status as VentureLifecycleStatus]
                      ?.tone ?? "neutral"
                  }
                />
                <h2 className="truncate font-display text-xl font-semibold text-hero-ink-foreground sm:text-2xl">
                  {primaryVenture.name}
                </h2>
                <p className="text-sm text-hero-ink-muted">
                  {[primaryVenture.sector, primaryVenture.stage, primaryVenture.country]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {primaryVenture.review_feedback &&
                  primaryVenture.lifecycle_status === "changes_requested" && (
                    <p className="mt-2 rounded-[10px] border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-hero-ink-foreground">
                      Reviewer note: {primaryVenture.review_feedback}
                    </p>
                  )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button variant="default" className="h-11 px-5" asChild>
                  <Link to="/build/ventures/$id" params={{ id: primaryVenture.id }}>
                    Manage venture
                    <ArrowRight className="size-4" strokeWidth={1.75} />
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  className="h-11 border-white/15 bg-white/5 text-hero-ink-foreground hover:bg-white/10"
                  asChild
                >
                  <Link to="/build/ventures/new">
                    <Plus className="size-4" strokeWidth={1.75} />
                    New venture
                  </Link>
                </Button>
              </div>
            </div>
          </DarkHeroCard>
        ) : (
          <DarkHeroCard>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-medium text-gold">Venture Registry</p>
                <h2 className="font-display text-xl font-semibold text-hero-ink-foreground sm:text-2xl">
                  Register your venture draft
                </h2>
                <p className="max-w-xl text-sm text-hero-ink-muted">
                  Create a structured venture record with team permissions, evidence-backed
                  traction metrics, and pitch documents. Save drafts anytime and submit for review
                  when ready.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button variant="default" className="h-11 px-5" asChild>
                  <Link to="/build/ventures/new">
                    <Plus className="size-4" strokeWidth={1.75} />
                    Create venture draft
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  className="h-11 border-white/15 bg-white/5 text-hero-ink-foreground hover:bg-white/10"
                  asChild
                >
                  <Link to="/vantage">
                    <Gauge className="size-4" strokeWidth={1.75} />
                    {hasAssessment ? "Update AVA" : "Take AVA"}
                  </Link>
                </Button>
              </div>
            </div>
          </DarkHeroCard>
        )}
      </div>

      {/* Real Operational Metrics — strict tabular-nums, zero valuations or fabricated claims */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile
          label="AVA Readiness"
          value={
            assessmentQuery.isPending
              ? "—"
              : assessmentQuery.isError
                ? "Unavailable"
                : hasAssessment
                  ? `${formatDot(avaScore)} / 1000`
                  : "Not assessed"
          }
          meta={hasAssessment ? "Operational benchmark" : "Start in Build → AVA"}
          icon={Gauge}
          accent="emerald"
        />
        <MetricTile
          label="My Ventures"
          value={venturesQuery.isPending ? "—" : String(ventures.length)}
          meta={
            ventures.length > 0
              ? `${ventures.filter((v) => v.lifecycle_status === "published").length} published`
              : "No ventures yet"
          }
          icon={Layers}
        />
        <MetricTile
          label="DOT Credits"
          value={
            wallet.isPending
              ? "—"
              : wallet.isError
                ? "Unavailable"
                : `${formatDot(balance)} DOT`
          }
          meta="Non-cash platform credits"
          icon={Wallet}
          accent="gold"
        />
        <MetricTile
          label="Current Stage"
          value={normalizedStage}
          meta={roles.includes("founder") ? "Founder progression" : activeRoleLabel}
          icon={Building2}
        />
      </div>

      {/* Quick Workspace Links (focused, zero clutter) */}
      <section className="mt-7 space-y-3">
        <SectionHeading title="Build & Progression" actionLabel="Open Build" actionTo="/build" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            to="/vantage"
            className="flex items-start justify-between gap-3 rounded-[16px] border border-border bg-card p-4 transition-colors hover:bg-muted/50"
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">AVA Assessment</p>
              <p className="text-xs text-muted-foreground">
                {hasAssessment
                  ? "Reassess your venture to track monthly improvement."
                  : "Complete your baseline operational readiness review."}
              </p>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          </Link>

          <Link
            to="/spotlight"
            className="flex items-start justify-between gap-3 rounded-[16px] border border-border bg-card p-4 transition-colors hover:bg-muted/50"
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Spotlight</p>
              <p className="text-xs text-muted-foreground">
                Manage venture visibility campaigns and review status.
              </p>
            </div>
            <Sparkles className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
          </Link>

          <Link
            to="/foundry"
            className="flex items-start justify-between gap-3 rounded-[16px] border border-border bg-card p-4 transition-colors hover:bg-muted/50"
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">ARISE Foundry</p>
              <p className="text-xs text-muted-foreground">
                Structured founder execution cohort hosted on DOT.
              </p>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          </Link>
        </div>
      </section>

      {/* Preserved Builders Challenge Component */}
      <ChallengeJourney compact />

      {/* 6-Stage Progression Strip (DOT Learn removed) */}
      {roles.includes("founder") && (
        <section className="mt-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-foreground">
              Founder progression
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {Math.max(currentStageIndex + 1, 1)} / {JOURNEY_STAGES.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {JOURNEY_STAGES.map((label, i) => {
              const done = currentStageIndex >= 0 && i < currentStageIndex;
              const current = i === currentStageIndex || (currentStageIndex < 0 && i === 0);
              return (
                <div
                  key={label}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
                    done && "border-primary/30 bg-primary/10 text-primary",
                    current && "border-gold/40 bg-gold/10 text-gold",
                    !done && !current && "border-border bg-card text-muted-foreground",
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="size-3.5" strokeWidth={1.75} />
                  ) : (
                    <Circle className="size-3.5" strokeWidth={1.75} />
                  )}
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Clean Ref B Divider-Based Recent Activity */}
      <section className="mt-7 space-y-3">
        <SectionHeading title="Recent credit activity" actionLabel="Open Wallet" actionTo="/wallet" />
        {activityQuery.isPending ? (
          <RowSkeleton rows={3} />
        ) : activityQuery.isError ? (
          <div className="flex items-center gap-2 rounded-[16px] border border-border bg-card p-4 text-sm text-muted-foreground">
            <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
            <span>Wallet activity is temporarily unavailable.</span>
          </div>
        ) : !activityQuery.data?.length ? (
          <div className="rounded-[16px] border border-border bg-card p-5 text-sm text-muted-foreground">
            No credit transactions recorded yet. Non-cash DOT credit activity will appear here.
          </div>
        ) : (
          <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
            {activityQuery.data.slice(0, 5).map((tx) => {
              const isCredit = tx.amount > 0;
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {tx.description || tx.type}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      {new Date(tx.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-sm font-semibold tabular-nums",
                      isCredit ? "text-primary" : "text-foreground",
                    )}
                  >
                    {isCredit ? "+" : ""}
                    {formatDot(tx.amount)} DOT
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ProfileEditDialog open={showEditProfile} onOpenChange={setShowEditProfile} />
    </AppShell>
  );
}
