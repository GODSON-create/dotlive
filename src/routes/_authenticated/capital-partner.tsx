import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  Compass,
  Filter,
  Loader2,
  Lock,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { VENTURE_STAGES } from "@/lib/constants";
import { listFindrMarketplaceFn } from "@/lib/findr.functions";
import { EmptyState, StatusIndicator } from "@/components/dot/DotPrimitives";

export const Route = createFileRoute("/_authenticated/capital-partner")({
  head: () => ({
    meta: [
      { title: "Capital Partner Portal — BUILD" },
      {
        name: "description",
        content: "Institutional venture pipeline, mandate discovery, and AURION portfolio records.",
      },
    ],
  }),
  component: CapitalPartnerPage,
});

interface PipelineVenture {
  id: string;
  slug: string;
  name: string;
  sector: string;
  stage: string;
  country: string | null;
  city: string | null;
  published_at: string | null;
}

function CapitalPartnerPage() {
  const { user, roles, loading } = useAuth();
  const [selectedPipelineStage, setSelectedPipelineStage] = useState<string>("all");

  const isAuthorized =
    roles.includes("capital_partner") || roles.includes("admin") || roles.includes("super_admin");

  const listMarketplace = useServerFn(listFindrMarketplaceFn);
  const { data, isPending } = useQuery({
    queryKey: ["findr-marketplace", user?.id],
    queryFn: () => listMarketplace(),
    enabled: !!user && isAuthorized,
  });

  const pipeline = useMemo(
    () => (data?.ventures ?? []) as PipelineVenture[],
    [data?.ventures],
  );

  const filteredPipeline = useMemo(
    () =>
      pipeline.filter((v) =>
        selectedPipelineStage === "all" ? true : v.stage === selectedPipelineStage,
      ),
    [pipeline, selectedPipelineStage],
  );

  if (loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (!isAuthorized) {
    return (
      <AppShell>
        <EmptyState
          icon={Lock}
          title="Capital Partner authorization required"
          description="This institutional workspace is restricted to approved Capital Partners and DOT administrators."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="default" className="rounded-full" asChild>
                <Link to="/invest">Return to Invest</Link>
              </Button>
              <Button variant="outline" className="rounded-full" asChild>
                <Link to="/findr">
                  <Compass className="size-4" />
                  Browse FINDR
                </Link>
              </Button>
            </div>
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold text-foreground">
            <Building2 className="size-7 text-primary" />
            Capital Partner Portal
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review DOT-approved ventures across sectors and stages from the canonical registry.
          </p>
        </div>
        <Button variant="outline" className="w-fit rounded-full" asChild>
          <Link to="/findr">
            <Compass className="size-4" />
            Open FINDR
          </Link>
        </Button>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        Commitment and drawdown tracking synchronize through AURION once institutional firm records
        are linked. No placeholder balances or synthetic commitments are displayed.
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Venture Pipeline */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-foreground">
              <Briefcase className="size-5 text-primary" />
              Active Venture Pipeline ({filteredPipeline.length})
            </h2>

            <div className="flex items-center gap-2">
              <Filter className="size-3.5 text-muted-foreground" />
              <select
                aria-label="Filter pipeline by stage"
                value={selectedPipelineStage}
                onChange={(e) => setSelectedPipelineStage(e.target.value)}
                className="h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                <option value="all">All Venture Stages</option>
                {VENTURE_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-muted-foreground">
                    <th className="p-4 font-semibold uppercase">Venture</th>
                    <th className="p-4 font-semibold uppercase">Sector</th>
                    <th className="p-4 font-semibold uppercase">Stage</th>
                    <th className="p-4 font-semibold uppercase">Location</th>
                    <th className="p-4 text-center font-semibold uppercase">Status</th>
                    <th className="p-4 text-center font-semibold uppercase">Dossier</th>
                  </tr>
                </thead>
                <tbody>
                  {isPending ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        <Loader2 className="mx-auto size-5 animate-spin text-primary" />
                      </td>
                    </tr>
                  ) : filteredPipeline.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        No published ventures match this stage filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPipeline.map((v) => (
                      <tr
                        key={v.id}
                        className="border-b border-border/50 transition-colors last:border-0 hover:bg-muted/20"
                      >
                        <td className="p-4 font-semibold text-foreground">{v.name}</td>
                        <td className="p-4 text-muted-foreground">{v.sector}</td>
                        <td className="p-4">
                          <Badge variant="secondary" className="py-0.5 text-[10px]">
                            {v.stage}
                          </Badge>
                        </td>
                        <td className="p-4 text-muted-foreground">
                          {[v.city, v.country].filter(Boolean).join(", ") || "—"}
                        </td>
                        <td className="p-4 text-center">
                          <StatusIndicator label="Published" tone="emerald" />
                        </td>
                        <td className="p-4 text-center">
                          <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" asChild>
                            <Link to="/venture/$slug" params={{ slug: v.slug }}>
                              Inspect <ArrowUpRight className="ml-1 size-3" />
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Portfolio Activity widget */}
        <div className="space-y-4 lg:col-span-4">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-foreground">
            <Users className="size-5 text-gold" />
            Portfolio Performance
          </h2>

          <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            No portfolio companies are linked to your Capital Partner account yet. Verified holdings
            sync automatically once AURION portfolio records are active.
          </div>
        </div>
      </div>
    </AppShell>
  );
}
