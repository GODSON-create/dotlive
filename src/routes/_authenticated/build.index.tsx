import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  Gauge,
  Layers,
  Plus,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { listMyVentures } from "@/lib/ventures.functions";
import {
  VENTURE_ROLE_LABELS,
  VENTURE_STATUS_META,
  type VentureLifecycleStatus,
  type VentureMemberRole,
} from "@/lib/ventures";
import {
  CardSkeleton,
  EmptyState,
  NestedCard,
  NestedInner,
  PageHeader,
  StatusIndicator,
  SubNavTabs,
} from "@/components/dot/DotPrimitives";

export const Route = createFileRoute("/_authenticated/build/")({
  head: () => ({
    meta: [
      { title: "Build — Ventures & Readiness — DOT" },
      {
        name: "description",
        content: "Create, edit, submit, and publish your ventures on DOT.",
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

  const ventures = venturesQuery.data?.ventures ?? [];
  const schemaReady = venturesQuery.data?.schemaReady ?? true;

  return (
    <AppShell>
      <PageHeader
        eyebrow="Build Workspace"
        title="Your Ventures"
        description="Create drafts, collaborate with co-founders, attach traction evidence, and submit approved ventures for discovery."
        action={
          <Button variant="default" className="h-11 px-5" asChild>
            <Link to="/build/ventures/new">
              <Plus className="size-4" strokeWidth={1.75} />
              New venture
            </Link>
          </Button>
        }
      />

      <SubNavTabs<BuildTab>
        className="mt-6"
        active={activeTab}
        onChange={setActiveTab}
        ariaLabel="Build sections"
        tabs={[
          { value: "ventures", label: "Ventures", count: ventures.length },
          { value: "readiness", label: "Readiness & Programmes" },
        ]}
      />

      {activeTab === "ventures" ? (
        <div className="mt-6 space-y-4">
          {!schemaReady && (
            <div className="flex items-start gap-3 rounded-[16px] border border-gold/30 bg-gold/5 p-4 text-sm text-foreground">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.75} />
              <div>
                <p className="font-medium">Venture Registry migration 0009 pending</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Migration <span className="font-mono">0009_dot_foundation_ventures_and_flags.sql</span>{" "}
                  is ready in the repository and awaits deployment approval before live venture
                  records are stored.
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
            <div className="rounded-[20px] border border-border bg-card p-6 text-sm text-muted-foreground">
              <p>Could not load your ventures right now.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void venturesQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : ventures.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No ventures created yet"
              description="Start a private venture draft to document your company, team, traction evidence, and pitch deck."
              action={
                <Button variant="default" className="h-11 px-5" asChild>
                  <Link to="/build/ventures/new">
                    <Plus className="size-4" strokeWidth={1.75} />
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
                return (
                  <NestedCard key={v.id} className="flex flex-col justify-between gap-3">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3 px-1 pt-1">
                        <div className="flex items-center gap-3 min-w-0">
                          {v.logo_url ? (
                            <img
                              src={v.logo_url}
                              alt={`${v.name} logo`}
                              className="size-10 shrink-0 rounded-[10px] border border-border object-cover"
                            />
                          ) : (
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-border bg-hero-ink font-display text-sm font-semibold text-hero-ink-foreground">
                              {v.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <h2 className="truncate font-display text-base font-semibold text-foreground">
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

                      <NestedInner className="space-y-2">
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {v.tagline || v.description || "Draft venture — add a concise summary."}
                        </p>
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
                          <div className="rounded-[8px] border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                            Feedback: {v.review_feedback}
                          </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-2 px-1 pt-1">
                      <span className="font-mono text-xs text-muted-foreground">/{v.slug}</span>
                      <Button variant="default" size="sm" className="h-9 px-4" asChild>
                        <Link to="/build/ventures/$id" params={{ id: v.id }}>
                          Manage
                          <ArrowRight className="size-3.5" strokeWidth={1.75} />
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
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[
            {
              title: "AVA Readiness Assessment",
              desc: "Evaluate operational maturity across market, product, team, and validation.",
              to: "/vantage",
              icon: Gauge,
            },
            {
              title: "Builders Challenge",
              desc: "Follow your 90-day milestone cadence and evidence submissions.",
              to: "/challenge",
              icon: CalendarCheck,
            },
            {
              title: "ARISE Foundry",
              desc: "Join structured execution cohorts hosted on DOT.",
              to: "/foundry",
              icon: Building2,
            },
            {
              title: "Spotlight Campaigns",
              desc: "Manage ecosystem visibility campaigns for your venture.",
              to: "/spotlight",
              icon: Sparkles,
            },
          ].map((tool) => (
            <Link
              key={tool.to}
              to={tool.to}
              className="flex items-start justify-between gap-4 rounded-[20px] border border-border bg-card p-5 transition-colors hover:bg-muted/50"
            >
              <div className="space-y-1.5">
                <tool.icon className="size-5 text-primary" strokeWidth={1.75} />
                <h3 className="pt-1 font-display text-base font-semibold text-foreground">
                  {tool.title}
                </h3>
                <p className="text-sm text-muted-foreground">{tool.desc}</p>
              </div>
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
