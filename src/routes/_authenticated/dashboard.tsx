import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Circle,
  Compass,
  Edit3,
  FileCheck2,
  Gauge,
  GraduationCap,
  Layers,
  MessageSquareText,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import {
  useAssessments,
  useFounderProfile,
  useMyMemberships,
  useTransactions,
  useWallet,
} from "@/hooks/use-dot-data";
import { JOURNEY_STAGES, ROLE_LABELS, formatDot } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { ProfileEditDialog } from "@/components/app/ProfileEditDialog";
import { ChallengeJourney } from "@/components/app/ChallengeJourney";
import { listMyVentures } from "@/lib/ventures.functions";
import { getUnifiedWalletContextFn, listFindrMarketplaceFn } from "@/lib/findr.functions";
import { VENTURE_STATUS_META, type VentureLifecycleStatus } from "@/lib/ventures";
import {
  CardSkeleton,
  RowSkeleton,
  SectionHeading,
  StatusIndicator,
} from "@/components/dot/DotPrimitives";
import { SwipeDeck } from "@/components/dot/SwipeDeck";
import {
  CircularActionButton,
  ObsidianCommandHero,
  ReadinessScoreBanner,
  RealDataSparkline,
  TintedBentoTile,
} from "@/components/dot/WorkspacePrimitives";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Command Centre — BUILD" },
      {
        name: "description",
        content:
          "Role-adaptive BUILD command centre for venture building, AVA readiness, FINDR discovery, learning progress, and AURION-powered wallet overview.",
      },
    ],
  }),
  component: Dashboard,
});

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function Dashboard() {
  const { profile, activeRole, roles, user } = useAuth();
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [activeSlide, setActiveSlide] = useState("command");

  const wallet = useWallet();
  const balance = wallet.data ?? 0;
  const { data: founder } = useFounderProfile();
  const assessmentQuery = useAssessments();
  const assessments = assessmentQuery.data ?? [];
  const membershipsQuery = useMyMemberships();
  const memberships = membershipsQuery.data ?? [];
  const activityQuery = useTransactions();

  const listVenturesFn = useServerFn(listMyVentures);
  const venturesQuery = useQuery({
    queryKey: ["my-ventures", user?.id],
    queryFn: () => listVenturesFn(),
    enabled: !!user,
  });

  const findrFn = useServerFn(listFindrMarketplaceFn);
  const findrQuery = useQuery({
    queryKey: ["dashboard-findr-preview", user?.id],
    queryFn: () => findrFn(),
    enabled: !!user,
    staleTime: 60_000,
  });

  const walletCtxFn = useServerFn(getUnifiedWalletContextFn);
  const walletCtxQuery = useQuery({
    queryKey: ["unified-wallet-context", user?.id],
    queryFn: () => walletCtxFn(),
    enabled: !!user,
    staleTime: 60_000,
  });

  const ventures = venturesQuery.data?.ventures ?? [];
  const primaryVenture = ventures[0] ?? null;
  const publishedVentureCount = ventures.filter((v) => v.lifecycle_status === "published").length;

  const latestAssessment = assessments[assessments.length - 1];
  const avaScore = founder?.vantage_point ?? latestAssessment?.vantage_point ?? 0;
  const hasAssessment = assessments.length > 0;
  const avaTrend = useMemo(
    () => assessments.map((a) => Number(a.vantage_point ?? 0)).filter((n) => Number.isFinite(n)),
    [assessments],
  );

  const VENTURE_TO_JOURNEY_STAGE: Record<string, (typeof JOURNEY_STAGES)[number]> = {
    Idea: "Assess",
    Prototype: "Build",
    MVP: "Build",
    "Early Traction": "Validate",
    Growth: "Pitch",
    Scale: "Scale",
  };
  const rawStage = (founder?.stage ||
    (primaryVenture?.stage ? VENTURE_TO_JOURNEY_STAGE[primaryVenture.stage] : null) ||
    "Assess") as string;
  const normalizedStage = rawStage === "Learn" ? "Build" : rawStage;
  const currentStageIndex = JOURNEY_STAGES.indexOf(
    normalizedStage as (typeof JOURNEY_STAGES)[number],
  );

  const isInvestorRole = activeRole === "investor" || activeRole === "capital_partner";
  const displayName = profile?.name?.split(" ")[0] || "Member";
  const activeRoleLabel = activeRole ? ROLE_LABELS[activeRole] : "Workspace";
  const primaryCommunityName = (
    memberships[0]?.communities as { name?: string } | null | undefined
  )?.name;

  const findrVentures = (findrQuery.data?.ventures ?? []) as Array<{
    id: string;
    slug: string;
    name: string;
    sector: string;
    stage: string;
    country: string | null;
    tagline: string | null;
  }>;
  const findrAssets = (findrQuery.data?.assets ?? []) as Array<{
    id: string;
    slug: string;
    title: string;
    asset_category: string;
    location_country: string | null;
    summary: string;
  }>;
  const findrWatchlist = (findrQuery.data?.watchlist ?? []) as Array<{
    id: string;
    listing_type: string;
    listing_id: string;
  }>;
  const findrEnquiries = (findrQuery.data?.enquiries ?? []) as Array<{
    id: string;
    listing_title: string;
    enquiry_type: string;
    status: string;
    created_at: string;
    sender_id: string;
    recipient_id: string;
  }>;

  const totalWatchlistCount = findrWatchlist.length;
  const totalEnquiryCount = findrEnquiries.length;

  // Real, computed recommended next actions for founders (zero fabricated tasks)
  const founderNextActions = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      to: string;
      cta: string;
      tone: "emerald" | "gold" | "neutral";
    }> = [];

    if (primaryVenture?.lifecycle_status === "changes_requested") {
      items.push({
        id: "review-feedback",
        title: `Address review feedback for ${primaryVenture.name}`,
        detail: primaryVenture.review_feedback || "Update your venture dossier and re-submit.",
        to: `/build/ventures/${primaryVenture.id}`,
        cta: "Open dossier",
        tone: "gold",
      });
    }
    if (ventures.length === 0) {
      items.push({
        id: "create-venture",
        title: "Register your first venture draft",
        detail: "Establish your canonical company record, team roles, milestones, and pitch dossier.",
        to: "/build/ventures/new",
        cta: "Create draft",
        tone: "emerald",
      });
    } else if (primaryVenture && primaryVenture.lifecycle_status === "draft") {
      items.push({
        id: "complete-dossier",
        title: `Complete ${primaryVenture.name} venture dossier`,
        detail: "Add milestones, traction evidence, and pitch documents before submitting for review.",
        to: `/build/ventures/${primaryVenture.id}`,
        cta: "Continue build",
        tone: "emerald",
      });
    }
    if (!hasAssessment) {
      items.push({
        id: "baseline-ava",
        title: "Run your baseline AVA readiness assessment",
        detail: "Benchmark operational readiness across team, product, market, and governance.",
        to: "/vantage",
        cta: "Start AVA",
        tone: "emerald",
      });
    }
    items.push({
      id: "dot-build-2027",
      title: "DOT BUILD 2027 · $100,000 Builder Package",
      detail:
        "Manage your builder profile, Route A/B application, mutual-consent team matching, and 90-day sprint deliverables.",
      to: "/dot-build-programme",
      cta: "Open programme",
      tone: "gold",
    });

    if (memberships.length === 0) {
      items.push({
        id: "join-community",
        title: "Connect with a founder community",
        detail: "Join regional, university, or sector hubs on BUILD to collaborate with peers.",
        to: "/explore-communities",
        cta: "Explore hubs",
        tone: "neutral",
      });
    }
    return items.slice(0, 4);
  }, [primaryVenture, ventures.length, hasAssessment, memberships.length]);

  const aurionWalletResult = walletCtxQuery.data?.aurionWallet;
  const aurionPositionsResult = walletCtxQuery.data?.aurionPositions;
  const aurionLive = Boolean(aurionWalletResult?.ok);

  return (
    <AppShell>
      {/* Image 1 Personal Greeting Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="size-12 shrink-0 rounded-full border border-border object-cover shadow-xs"
            />
          ) : (
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border bg-hero-ink font-display text-base font-semibold text-hero-ink-foreground shadow-xs">
              {displayName.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-muted-foreground">
              {getTimeGreeting()} · {activeRoleLabel}
              {primaryCommunityName ? ` · ${primaryCommunityName}` : ""}
            </p>
            <h1 className="truncate font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {displayName}
            </h1>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowEditProfile(true)}
          className="h-10 shrink-0 rounded-full px-4"
        >
          <Edit3 className="size-4" strokeWidth={1.75} />
          <span className="hidden sm:inline">Edit profile</span>
        </Button>
      </div>

      {/* Swipeable Full-Screen Command Deck (Part D — Swipe between focused panels instead of long scrolling) */}
      <SwipeDeck
        className="mt-5"
        persistKey={`dashboard-deck-${isInvestorRole ? "investor" : "founder"}`}
        activeId={activeSlide}
        onSlideChange={(id) => setActiveSlide(id)}
        ariaLabel="Command centre views"
        slides={[
          {
            id: "command",
            label: isInvestorRole ? "Portfolio Command" : "Command Overview",
            shortLabel: "Command",
            icon: Layers,
            content: (
              <div className="space-y-5">
                {venturesQuery.isPending ? (
                  <CardSkeleton />
                ) : isInvestorRole ? (
                  <ObsidianCommandHero
                    eyebrow={
                      <span className="inline-flex items-center gap-1.5">
                        <Briefcase className="size-3.5 text-gold" strokeWidth={1.8} />
                        <span>
                          {activeRole === "capital_partner"
                            ? "Capital Partner Command Centre"
                            : "Investor Command Centre"}
                        </span>
                      </span>
                    }
                    badge={
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-gold">
                        <ShieldCheck className="size-3.5" strokeWidth={1.8} />
                        {profile?.verified ? "Verified Member" : "Verification Pending"}
                      </span>
                    }
                  >
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-hero-ink-muted">
                          AURION Portfolio Valuation
                        </p>
                        <p className="font-display text-4xl font-bold tracking-tight text-hero-ink-foreground tabular-nums sm:text-5xl">
                          {aurionLive && aurionWalletResult?.ok && aurionWalletResult.data.totalPortfolioUsd
                            ? aurionWalletResult.data.totalPortfolioUsd
                            : "Pending Sync"}
                        </p>
                        <p className="max-w-xl text-xs text-hero-ink-muted">
                          {aurionLive
                            ? "Reconciled live with AURION canonical asset & settlement ledger."
                            : "AURION portfolio valuation connects once live endpoints are verified. Zero synthetic balances are displayed."}
                        </p>
                      </div>
                      <div className="grid grid-cols-4 gap-3 sm:gap-4">
                        <CircularActionButton icon={Compass} label="FINDR" to="/findr" />
                        <CircularActionButton icon={Briefcase} label="Invest" to="/invest" />
                        <CircularActionButton icon={Wallet} label="Wallet" to="/wallet" />
                        <CircularActionButton
                          icon={Building2}
                          label={activeRole === "capital_partner" ? "Partners" : "Deal Flow"}
                          to={activeRole === "capital_partner" ? "/capital-partner" : "/investor"}
                        />
                      </div>
                    </div>
                  </ObsidianCommandHero>
                ) : (
                  <ObsidianCommandHero
                    eyebrow={
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="size-3.5 text-primary" strokeWidth={1.8} />
                        <span>
                          {primaryVenture ? "Active Venture Operating Record" : "BUILD Venture Operating Workspace"}
                        </span>
                      </span>
                    }
                    badge={
                      primaryVenture ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-hero-ink-foreground">
                          <StatusIndicator
                            label={
                              VENTURE_STATUS_META[
                                primaryVenture.lifecycle_status as VentureLifecycleStatus
                              ]?.label ?? primaryVenture.lifecycle_status
                            }
                            tone={
                              VENTURE_STATUS_META[
                                primaryVenture.lifecycle_status as VentureLifecycleStatus
                              ]?.tone ?? "neutral"
                            }
                          />
                        </span>
                      ) : (
                        <span className="rounded-full border border-gold/30 bg-gold/15 px-3 py-1 text-xs font-medium text-gold">
                          Stage: {normalizedStage}
                        </span>
                      )
                    }
                  >
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                      <div className="min-w-0 space-y-2.5">
                        <h2 className="truncate font-display text-3xl font-bold tracking-tight text-hero-ink-foreground sm:text-4xl">
                          {primaryVenture ? primaryVenture.name : "Build your venture dossier"}
                        </h2>
                        <p className="max-w-xl text-sm text-hero-ink-muted">
                          {primaryVenture
                            ? [primaryVenture.sector, primaryVenture.stage, primaryVenture.country]
                                .filter(Boolean)
                                .join(" · ")
                            : "Register your venture draft with a guided 7-step flow, track milestones, complete AVA readiness, and publish reviewed opportunities on FINDR."}
                        </p>
                        {primaryVenture?.review_feedback &&
                          primaryVenture.lifecycle_status === "changes_requested" && (
                            <p className="rounded-xl border border-destructive/35 bg-destructive/15 px-3.5 py-2 text-xs text-hero-ink-foreground">
                              Reviewer note: {primaryVenture.review_feedback}
                            </p>
                          )}
                        <div className="flex flex-wrap gap-2.5 pt-1">
                          {primaryVenture ? (
                            <Button variant="default" className="h-11 rounded-full px-5" asChild>
                              <Link to="/build/ventures/$id" params={{ id: primaryVenture.id }}>
                                Open venture dossier
                                <ArrowRight className="size-4" strokeWidth={1.8} />
                              </Link>
                            </Button>
                          ) : (
                            <Button variant="default" className="h-11 rounded-full px-5" asChild>
                              <Link to="/build/ventures/new">
                                <Plus className="size-4" strokeWidth={1.8} />
                                Create venture draft
                              </Link>
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            className="h-11 rounded-full border-white/15 bg-white/8 px-5 text-hero-ink-foreground hover:bg-white/15"
                            asChild
                          >
                            <Link to="/build">All ventures ({ventures.length})</Link>
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-3 sm:gap-4">
                        <CircularActionButton icon={Plus} label="New Draft" to="/build/ventures/new" />
                        <CircularActionButton icon={Gauge} label="AVA" to="/vantage" />
                        <CircularActionButton icon={Compass} label="FINDR" to="/findr" />
                        <CircularActionButton icon={Wallet} label="Wallet" to="/wallet" />
                      </div>
                    </div>
                  </ObsidianCommandHero>
                )}

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {isInvestorRole ? (
                    <>
                      <TintedBentoTile
                        label="Watchlist"
                        value={String(totalWatchlistCount)}
                        meta="Saved ventures & assets"
                        icon={Bookmark}
                        tone="emerald"
                        to="/findr"
                      />
                      <TintedBentoTile
                        label="FINDR Listings"
                        value={String(findrVentures.length + findrAssets.length)}
                        meta={`${findrVentures.length} ventures · ${findrAssets.length} assets`}
                        icon={Compass}
                        tone="gold"
                        onClick={() => setActiveSlide("opportunities")}
                      />
                      <TintedBentoTile
                        label="Deal Enquiries"
                        value={String(totalEnquiryCount)}
                        meta="Sent & active threads"
                        icon={MessageSquareText}
                        tone="neutral"
                        onClick={() => setActiveSlide("activity")}
                      />
                      <TintedBentoTile
                        label="DOT Credits"
                        value={wallet.isPending ? "—" : formatDot(balance)}
                        meta="Non-cash platform credits"
                        icon={Wallet}
                        tone="neutral"
                        to="/wallet"
                      />
                    </>
                  ) : (
                    <>
                      <TintedBentoTile
                        label="My Ventures"
                        value={venturesQuery.isPending ? "—" : String(ventures.length)}
                        meta={
                          publishedVentureCount > 0
                            ? `${publishedVentureCount} published on FINDR`
                            : "Private drafts in Build"
                        }
                        icon={Layers}
                        tone="emerald"
                        to="/build"
                      />
                      <TintedBentoTile
                        label="DOT Credits"
                        value={wallet.isPending ? "—" : formatDot(balance)}
                        meta="Non-cash credits · Wallet"
                        icon={Wallet}
                        tone="gold"
                        to="/wallet"
                      />
                      <TintedBentoTile
                        label="DOT BUILD 2027"
                        value="90 Days"
                        meta="Cohort workspace & matching"
                        icon={Sparkles}
                        tone="neutral"
                        to="/dot-build-programme"
                      />
                      <TintedBentoTile
                        label="Communities"
                        value={membershipsQuery.isPending ? "—" : String(memberships.length)}
                        meta={primaryCommunityName || "Explore founder hubs"}
                        icon={Users}
                        tone="neutral"
                        to="/explore-communities"
                      />
                    </>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: "readiness",
            label: isInvestorRole ? "Portfolio & Positions" : "Readiness & Progression",
            shortLabel: isInvestorRole ? "Positions" : "Readiness",
            icon: Gauge,
            content: (
              <div className="space-y-5">
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    {isInvestorRole ? (
                      <ReadinessScoreBanner
                        eyebrow="AURION Holdings & Watchlist"
                        title="Investment & Asset Positions"
                        scoreDisplay={
                          aurionPositionsResult?.ok ? String(aurionPositionsResult.data.length) : "0"
                        }
                        scoreSuffix="positions"
                        progressPercent={aurionPositionsResult?.ok ? 100 : 18}
                        tone="gold"
                        description={
                          aurionPositionsResult?.ok
                            ? "Active verified asset positions synced from AURION."
                            : "Live positions synchronize automatically once AURION custody & settlement endpoints are verified."
                        }
                        action={
                          <div className="flex flex-wrap gap-2">
                            <Button variant="default" size="sm" className="h-9 rounded-full px-4" asChild>
                              <Link to="/findr">
                                Explore FINDR <ArrowUpRight className="size-3.5" />
                              </Link>
                            </Button>
                            <Button variant="outline" size="sm" className="h-9 rounded-full px-4" asChild>
                              <Link to="/wallet">Open Wallet</Link>
                            </Button>
                          </div>
                        }
                      />
                    ) : (
                      <ReadinessScoreBanner
                        eyebrow="AVA Operational Readiness"
                        title={hasAssessment ? `Stage: ${normalizedStage}` : "Baseline Assessment Pending"}
                        scoreDisplay={
                          assessmentQuery.isPending ? "—" : hasAssessment ? formatDot(avaScore) : "0"
                        }
                        scoreSuffix="/ 1000"
                        progressPercent={Math.round((avaScore / 1000) * 100)}
                        tone="emerald"
                        description={
                          hasAssessment
                            ? `Computed from ${assessments.length} recorded AVA ${assessments.length === 1 ? "assessment" : "assessments"}.`
                            : "Complete the 20-point operational review to establish your readiness benchmark."
                        }
                        action={
                          <div className="space-y-3">
                            <RealDataSparkline values={avaTrend} height={54} tone="emerald" />
                            <Button variant="default" size="sm" className="h-9 w-full rounded-full" asChild>
                              <Link to="/vantage">
                                {hasAssessment ? "Reassess AVA readiness" : "Start AVA assessment"}
                                <ArrowRight className="size-3.5" />
                              </Link>
                            </Button>
                          </div>
                        }
                      />
                    )}
                  </div>

                  <div className="space-y-4 lg:col-span-6">
                    {!isInvestorRole && roles.includes("founder") && (
                      <section className="rounded-[22px] border border-border bg-card p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h2 className="font-display text-base font-semibold text-foreground">
                              Venture progression path
                            </h2>
                            <p className="text-xs text-muted-foreground">
                              Your live stage across DOT's 6 progression milestones.
                            </p>
                          </div>
                          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground tabular-nums">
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
                                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium",
                                  done && "border-primary/30 bg-primary/10 text-primary",
                                  current && "border-gold/40 bg-gold/12 text-gold",
                                  !done && !current && "border-border bg-surface-elevated/40 text-muted-foreground",
                                )}
                              >
                                {done ? (
                                  <CheckCircle2 className="size-3.5" strokeWidth={1.85} />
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

                    {!isInvestorRole && <ChallengeJourney compact />}
                  </div>
                </div>
              </div>
            ),
          },
          {
            id: "actions",
            label: "Actions, Learning & Hubs",
            shortLabel: "Next Steps",
            icon: FileCheck2,
            badge: founderNextActions.length || undefined,
            content: (
              <div className="space-y-6">
                {!isInvestorRole && founderNextActions.length > 0 && (
                  <section className="space-y-3">
                    <SectionHeading title="Recommended next actions" actionLabel="Open Build" actionTo="/build" />
                    <div className="grid gap-3 md:grid-cols-2">
                      {founderNextActions.map((item) => (
                        <Link
                          key={item.id}
                          to={item.to}
                          className="group flex items-center justify-between gap-4 rounded-[20px] border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-xs"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={cn(
                                "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
                                item.tone === "emerald" && "bg-primary/12 text-primary",
                                item.tone === "gold" && "bg-gold/15 text-gold",
                                item.tone === "neutral" && "bg-muted text-foreground",
                              )}
                            >
                              <FileCheck2 className="size-4" strokeWidth={1.8} />
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                              <p className="line-clamp-2 text-xs text-muted-foreground">{item.detail}</p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                            {item.cta}
                            <ArrowRight className="size-3.5" />
                          </span>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                <section className="space-y-3">
                  <SectionHeading title="Your Community Hubs" actionLabel="Explore hubs" actionTo="/explore-communities" />
                  {memberships.length === 0 ? (
                    <div className="rounded-[22px] border border-border bg-card p-6 text-center space-y-3">
                      <p className="text-sm text-muted-foreground">
                        You have not joined a community hub yet.
                      </p>
                      <Button variant="outline" size="sm" className="rounded-full" asChild>
                        <Link to="/explore-communities">Browse communities</Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {memberships.map((m) => {
                        const c = m.communities as { id?: string; name?: string; region?: string; category?: string } | null;
                        return (
                          <Link
                            key={m.id}
                            to="/explore-communities/$id"
                            params={{ id: c?.id ?? m.community_id }}
                            className="flex items-center justify-between gap-3 rounded-[20px] border border-border bg-card p-4 transition-colors hover:border-primary/35"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {c?.name || "Community Hub"}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {[c?.category, c?.region].filter(Boolean).join(" · ") || "Active member"}
                              </p>
                            </div>
                            <Sparkles className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            ),
          },
          {
            id: "opportunities",
            label: "FINDR Opportunities",
            shortLabel: "FINDR",
            icon: Compass,
            badge: findrVentures.length + findrAssets.length,
            content: (
              <div className="space-y-4">
                <SectionHeading
                  title="Published FINDR Ventures & Assets"
                  actionLabel="Open full marketplace"
                  actionTo="/findr"
                />
                {findrQuery.isPending ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <CardSkeleton />
                    <CardSkeleton />
                    <CardSkeleton />
                  </div>
                ) : findrVentures.length === 0 && findrAssets.length === 0 ? (
                  <div className="rounded-[24px] border border-border bg-card p-8 text-center space-y-3">
                    <Compass className="mx-auto size-7 text-muted-foreground" strokeWidth={1.6} />
                    <p className="font-display text-base font-semibold text-foreground">
                      No published opportunities yet
                    </p>
                    <p className="mx-auto max-w-md text-xs text-muted-foreground">
                      Reviewed ventures and eligible asset dossiers published by members appear here and in the FINDR marketplace.
                    </p>
                    <Button variant="default" size="sm" className="rounded-full px-5" asChild>
                      <Link to="/findr">Explore FINDR</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {findrVentures.slice(0, 6).map((v) => (
                      <Link
                        key={`v-${v.id}`}
                        to="/venture/$slug"
                        params={{ slug: v.slug }}
                        className="group flex flex-col justify-between gap-4 rounded-[24px] border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                                Venture
                              </span>
                              <h3 className="mt-2 truncate font-display text-base font-semibold text-foreground">
                                {v.name}
                              </h3>
                              <p className="truncate text-xs text-muted-foreground">
                                {[v.sector, v.stage, v.country].filter(Boolean).join(" · ")}
                              </p>
                            </div>
                            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                          </div>
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {v.tagline || "DOT-reviewed venture profile."}
                          </p>
                        </div>
                        <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                          <StatusIndicator label="DOT Reviewed" tone="emerald" />
                          <span className="font-medium text-primary">View details</span>
                        </div>
                      </Link>
                    ))}
                    {findrAssets.slice(0, 6).map((a) => (
                      <Link
                        key={`a-${a.id}`}
                        to="/findr"
                        className="group flex flex-col justify-between gap-4 rounded-[24px] border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-gold/40 hover:shadow-md"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="inline-flex rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-medium text-gold">
                                Asset Dossier
                              </span>
                              <h3 className="mt-2 truncate font-display text-base font-semibold text-foreground">
                                {a.title}
                              </h3>
                              <p className="truncate text-xs text-muted-foreground capitalize">
                                {[a.asset_category.replace(/_/g, " "), a.location_country]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-gold" />
                          </div>
                          <p className="line-clamp-2 text-xs text-muted-foreground">{a.summary}</p>
                        </div>
                        <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                          <StatusIndicator label="FINDR Asset" tone="gold" />
                          <span className="font-medium text-gold">Inspect in FINDR</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ),
          },
          {
            id: "activity",
            label: "Activity & Enquiries",
            shortLabel: "Activity",
            icon: MessageSquareText,
            badge: (activityQuery.data?.length ?? 0) + totalEnquiryCount || undefined,
            content: (
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="space-y-3">
                  <SectionHeading title="Recent credit activity" actionLabel="Open Wallet" actionTo="/wallet" />
                  {activityQuery.isPending ? (
                    <RowSkeleton rows={3} />
                  ) : activityQuery.isError ? (
                    <div className="flex items-center gap-2 rounded-[20px] border border-border bg-card p-4 text-sm text-muted-foreground">
                      <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
                      <span>Wallet activity is temporarily unavailable.</span>
                    </div>
                  ) : !activityQuery.data?.length ? (
                    <div className="rounded-[20px] border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                      No credit transactions recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-card">
                      {activityQuery.data.slice(0, 6).map((tx) => {
                        const isCredit = Number(tx.amount) >= 0;
                        return (
                          <div
                            key={tx.id}
                            className="flex items-center justify-between gap-4 px-4 py-3.5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={cn(
                                  "flex size-9 shrink-0 items-center justify-center rounded-full",
                                  isCredit ? "bg-primary/12 text-primary" : "bg-muted text-foreground",
                                )}
                              >
                                {isCredit ? (
                                  <ArrowDownLeft className="size-4" />
                                ) : (
                                  <ArrowUpRight className="size-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-foreground">
                                  {tx.description || tx.type}
                                </p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                  {tx.type === "Deposit" ? "DOT Credit Purchase" : tx.type} ·{" "}
                                  {new Date(tx.created_at).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 text-sm font-semibold tabular-nums",
                                isCredit ? "text-primary" : "text-foreground",
                              )}
                            >
                              {isCredit ? "+" : ""}
                              {formatDot(Number(tx.amount))} DOT
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="space-y-3">
                  <SectionHeading title="FINDR Enquiries" actionLabel="Open FINDR" actionTo="/findr" />
                  {findrEnquiries.length === 0 ? (
                    <div className="rounded-[22px] border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                      No venture or asset enquiries yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-card">
                      {findrEnquiries.map((e) => (
                        <div key={e.id} className="p-4 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {e.listing_title}
                            </p>
                            <StatusIndicator
                              label={e.status}
                              tone={e.status === "responded" ? "emerald" : "gold"}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {e.sender_id === user?.id ? "Sent" : "Received"} · {e.enquiry_type} ·{" "}
                            {new Date(e.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ),
          },
        ]}
      />

      <ProfileEditDialog open={showEditProfile} onOpenChange={setShowEditProfile} />
    </AppShell>
  );
}
