import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  Compass,
  FileCheck2,
  Gauge,
  GraduationCap,
  Layers,
  Plus,
  Sparkles,
  Trophy,
} from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useAssessments, useMyAcademyProgress } from "@/hooks/use-dot-data";
import { listMyVentures } from "@/lib/ventures.functions";
import {
  VENTURE_ROLE_LABELS,
  VENTURE_STATUS_META,
  type VentureLifecycleStatus,
  type VentureMemberRole,
} from "@/lib/ventures";
import { formatDot } from "@/lib/constants";
import {
  CardSkeleton,
  EmptyState,
  NestedCard,
  NestedInner,
  StatusIndicator,
  SubNavTabs,
} from "@/components/dot/DotPrimitives";
import {
  CircularActionButton,
  ObsidianCommandHero,
  TintedBentoTile,
} from "@/components/dot/WorkspacePrimitives";

export const Route = createFileRoute("/_authenticated/build/")({
  head: () => ({
    meta: [
      { title: "Ventures — Operating Workspace — BUILD" },
      {
        name: "description",
        content:
          "Create and manage ventures, co-founder permissions, milestones, evidence-backed traction, AVA readiness, and FINDR-ready dossiers.",
      },
    ],
  }),
  component: BuildWorkspacePage,
});

type BuildTab = "ventures" | "readiness";

function BuildWorkspacePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<BuildTab>("ventures");
  const listFn = useServerFn(listMyVentures);

  const venturesQuery = useQuery({
    queryKey: ["my-ventures", user?.id],
    queryFn: () => listFn(),
    enabled: !!user,
  });

  const assessmentsQuery = useAssessments();
  const academyQuery = useMyAcademyProgress();

  const ventures = venturesQuery.data?.ventures ?? [];
  const schemaReady = venturesQuery.data?.schemaReady ?? true;
  const publishedCount = ventures.filter((v) => v.lifecycle_status === "published").length;
  const reviewCount = ventures.filter(
    (v) => v.lifecycle_status === "submitted" || v.lifecycle_status === "under_review",
  ).length;
  const latestAva = assessmentsQuery.data?.[assessmentsQuery.data.length - 1]?.vantage_point ?? 0;

  return (
    <AppShell>
      {/* Signature Obsidian Venture Operating Hero */}
      <ObsidianCommandHero
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <Layers className="size-3.5 text-primary" strokeWidth={1.8} />
            <span>Venture Operating Workspace</span>
          </span>
        }
        badge={
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-hero-ink-foreground tabular-nums">
            {ventures.length} {ventures.length === 1 ? "venture" : "ventures"} · {publishedCount} published
          </span>
        }
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2.5">
            <h1 className="font-display text-3xl font-bold tracking-tight text-hero-ink-foreground sm:text-4xl">
              Build & Venture Dossiers
            </h1>
            <p className="max-w-xl text-sm text-hero-ink-muted">
              Maintain company records, co-founder roles, milestones, traction evidence, financial projections, and pitch documents — then publish approved dossiers to FINDR.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Button variant="default" className="h-11 rounded-full px-5" asChild>
                <Link to="/build/ventures/new">
                  <Plus className="size-4" strokeWidth={1.85} />
                  Create venture draft
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-11 rounded-full border-white/15 bg-white/8 px-5 text-hero-ink-foreground hover:bg-white/15"
                asChild
              >
                <Link to="/vantage">
                  <Gauge className="size-4" strokeWidth={1.8} />
                  AVA readiness ({latestAva ? `${formatDot(latestAva)}/1000` : "Start"})
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 sm:gap-4">
            <CircularActionButton icon={Plus} label="New Venture" to="/build/ventures/new" />
            <CircularActionButton icon={Gauge} label="AVA Score" to="/vantage" />
            <CircularActionButton icon={Compass} label="FINDR" to="/findr" />
            <CircularActionButton icon={Trophy} label="Pitchathons" to="/pitchathons" />
          </div>
        </div>
      </ObsidianCommandHero>

      {/* Real Workspace Summary Strip */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TintedBentoTile
          label="Total Ventures"
          value={venturesQuery.isPending ? "—" : String(ventures.length)}
          meta="Canonical DOT registry"
          icon={Layers}
          tone="emerald"
        />
        <TintedBentoTile
          label="Published on FINDR"
          value={venturesQuery.isPending ? "—" : String(publishedCount)}
          meta={reviewCount > 0 ? `${reviewCount} in review` : "Discovery ready"}
          icon={Compass}
          tone="gold"
          to="/findr"
        />
        <TintedBentoTile
          label="AVA Readiness"
          value={latestAva ? `${formatDot(latestAva)}` : "—"}
          meta={latestAva ? "Out of 1,000 benchmark" : "Baseline not yet taken"}
          icon={Gauge}
          tone="neutral"
          to="/vantage"
        />
        <TintedBentoTile
          label="Learning Modules"
          value={String(academyQuery.data?.completedModules ?? 0)}
          meta="Completed on BUILD"
          icon={GraduationCap}
          tone="neutral"
          to="/challenge"
        />
      </div>

      <SubNavTabs<BuildTab>
        className="mt-6"
        active={activeTab}
        onChange={setActiveTab}
        ariaLabel="Build workspace sections"
        tabs={[
          { value: "ventures", label: "Ventures & Dossiers", count: ventures.length },
          { value: "readiness", label: "Readiness, Cohorts & Visibility" },
        ]}
      />

      {activeTab === "ventures" ? (
        <div className="mt-6 space-y-4">
          {!schemaReady && (
            <div className="flex items-start gap-3 rounded-[18px] border border-gold/30 bg-gold/8 p-4 text-sm text-foreground">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.8} />
              <div>
                <p className="font-semibold">Venture Registry migration 0009 pending deployment</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Migrations <span className="font-mono">0009</span> and{" "}
                  <span className="font-mono">0010</span> are ready in the repository and await staging/production deployment approval before live venture records persist.
                </p>
              </div>
            </div>
          )}

          {venturesQuery.isPending ? (
            <div className="grid gap-4 md:grid-cols-2">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : venturesQuery.isError ? (
            <div className="rounded-[22px] border border-border bg-card p-6 text-sm text-muted-foreground">
              <p>Could not load your ventures right now.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 rounded-full"
                onClick={() => void venturesQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : ventures.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No ventures created yet"
              description="Start a private venture draft to assemble your company dossier, team permissions, business milestones, traction evidence, and pitch documents."
              action={
                <Button variant="default" className="h-11 rounded-full px-5" asChild>
                  <Link to="/build/ventures/new">
                    <Plus className="size-4" strokeWidth={1.8} />
                    Create venture draft
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {ventures.map((v) => {
                const statusMeta =
                  VENTURE_STATUS_META[v.lifecycle_status as VentureLifecycleStatus] ??
                  VENTURE_STATUS_META.draft;
                const roleLabel =
                  VENTURE_ROLE_LABELS[v.my_role as VentureMemberRole] ?? v.my_role;
                const baseCompletion = [
                  Boolean(v.name?.trim()),
                  Boolean(v.tagline?.trim()),
                  Boolean(v.description && v.description.trim().length >= 40),
                  Boolean(v.sector && v.country),
                ].filter(Boolean).length;
                const basePercent = Math.round((baseCompletion / 4) * 100);

                return (
                  <NestedCard
                    key={v.id}
                    className="flex flex-col justify-between gap-3 rounded-[24px] p-4 transition-all hover:border-primary/35 hover:shadow-md"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {v.logo_url ? (
                            <img
                              src={v.logo_url}
                              alt={`${v.name} logo`}
                              className="size-11 shrink-0 rounded-[12px] border border-border object-cover"
                            />
                          ) : (
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] border border-border bg-hero-ink font-display text-sm font-bold text-hero-ink-foreground">
                              {v.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <h2 className="truncate font-display text-base font-bold text-foreground">
                              {v.name}
                            </h2>
                            <p className="truncate text-xs text-muted-foreground">
                              {[v.sector, v.stage, v.country].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                        </div>
                        <StatusIndicator
                          label={statusMeta.label}
                          tone={statusMeta.tone}
                          className="shrink-0"
                        />
                      </div>

                      <NestedInner className="space-y-3 rounded-[14px]">
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {v.tagline || v.description || "Draft venture — open workspace to complete your dossier."}
                        </p>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              <FileCheck2 className="size-3.5 text-primary" />
                              Core profile completeness
                            </span>
                            <span className="tabular-nums font-semibold text-foreground">
                              {basePercent}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${basePercent}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{roleLabel}</span>
                          <span className="tabular-nums">
                            Updated {new Date(v.updated_at).toLocaleDateString()}
                          </span>
                        </div>
                      </NestedInner>

                      {v.review_feedback &&
                        (v.lifecycle_status === "changes_requested" ||
                          v.lifecycle_status === "rejected" ||
                          v.lifecycle_status === "suspended") && (
                          <div className="rounded-[12px] border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                            Feedback: {v.review_feedback}
                          </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-xs text-muted-foreground">/{v.slug}</span>
                      <Button variant="default" size="sm" className="h-9 rounded-full px-4" asChild>
                        <Link to="/build/ventures/$id" params={{ id: v.id }}>
                          Open workspace
                          <ArrowRight className="size-3.5" strokeWidth={1.8} />
                        </Link>
                      </Button>
                    </div>
                  </NestedCard>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "AVA Readiness Assessment",
              desc: "Evaluate operational maturity across market, product, team, and governance.",
              to: "/vantage",
              icon: Gauge,
            },
            {
              title: "Builders Challenge",
              desc: "Follow your 90-day milestone cadence and weekly execution check-ins.",
              to: "/challenge",
              icon: CalendarCheck,
            },
            {
              title: "Pitchathons",
              desc: "Apply to structured pitch cohorts and upload pitch decks securely.",
              to: "/pitchathons",
              icon: Trophy,
            },
            {
              title: "Spotlight Campaigns",
              desc: "Manage ecosystem visibility campaigns and review status.",
              to: "/spotlight",
              icon: Sparkles,
            },
            {
              title: "ARISE Foundry",
              desc: "Structured execution cohorts hosted on BUILD.",
              to: "/foundry",
              icon: Building2,
            },
            {
              title: "FINDR Discovery Preview",
              desc: "See how approved ventures and dossiers present to investors.",
              to: "/findr",
              icon: Compass,
            },
          ].map((tool) => (
            <Link
              key={tool.to}
              to={tool.to}
              className="group flex items-start justify-between gap-4 rounded-[22px] border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-sm"
            >
              <div className="space-y-2">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <tool.icon className="size-5" strokeWidth={1.75} />
                </span>
                <p className="font-display text-base font-semibold text-foreground">{tool.title}</p>
                <p className="text-xs text-muted-foreground">{tool.desc}</p>
              </div>
              <ArrowUpRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                strokeWidth={1.75}
              />
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
