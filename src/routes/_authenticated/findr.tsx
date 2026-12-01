import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Compass, Search, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { INDUSTRIES, VENTURE_STAGES } from "@/lib/constants";
import { listPublishedVenturesFn } from "@/lib/ventures.functions";
import {
  CardSkeleton,
  EmptyState,
  NestedCard,
  NestedInner,
  PageHeader,
  StatusIndicator,
} from "@/components/dot/DotPrimitives";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/findr")({
  head: () => ({
    meta: [
      { title: "FINDR — Venture Discovery — DOT" },
      {
        name: "description",
        content: "Discover DOT-reviewed venture profiles on FINDR.",
      },
    ],
  }),
  component: FindrPage,
});

function FindrPage() {
  const [queryText, setQueryText] = useState("");
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [selectedStage, setSelectedStage] = useState<string>("All");

  const listPublished = useServerFn(listPublishedVenturesFn);
  const query = useQuery({
    queryKey: ["findr-published-ventures"],
    queryFn: () => listPublished(),
  });

  const ventures = useMemo(() => query.data?.ventures ?? [], [query.data?.ventures]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return ventures.filter((v) => {
      if (selectedSector !== "All" && v.sector !== selectedSector) return false;
      if (selectedStage !== "All" && v.stage !== selectedStage) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.sector.toLowerCase().includes(q) ||
        (v.tagline ?? "").toLowerCase().includes(q) ||
        (v.country ?? "").toLowerCase().includes(q)
      );
    });
  }, [ventures, queryText, selectedSector, selectedStage]);

  return (
    <AppShell>
      <PageHeader
        eyebrow="FINDR Discovery"
        title="Approved ventures"
        description="Browse ventures reviewed and published by founders on DOT. Formal investment offerings and investor inquiry flows activate in Phase 2 once connected to AURION."
        action={
          <Button variant="outline" className="h-10" asChild>
            <Link to="/build/ventures/new">List your venture</Link>
          </Button>
        }
      />

      {/* Search & Horizontal Verified Filter Pills (Ref A + Ref C pattern) */}
      <div className="mt-6 space-y-3">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
          />
          <Input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search ventures, sectors, or countries"
            className="h-11 rounded-full pl-10"
            aria-label="Search published ventures"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {["All", ...INDUSTRIES.slice(0, 7)].map((sector) => {
            const active = selectedSector === sector;
            return (
              <button
                key={sector}
                type="button"
                onClick={() => setSelectedSector(sector)}
                className={cn(
                  "h-9 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {sector}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {["All", ...VENTURE_STAGES].map((stage) => {
            const active = selectedStage === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setSelectedStage(stage)}
                className={cn(
                  "h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {stage}
              </button>
            );
          })}
        </div>
      </div>

      {/* Non-endorsement boundary disclosure */}
      <div className="mt-5 flex items-start gap-2.5 rounded-[14px] border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.75} />
        <span>
          A published venture profile indicates DOT profile review only — not investment approval,
          due diligence completion, or an active AURION offering.
        </span>
      </div>

      {/* Results */}
      <div className="mt-6">
        {query.isPending ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No published ventures match these filters"
            description="Approved ventures appear here automatically once founders publish them from their Build workspace."
            action={
              <Button variant="default" asChild>
                <Link to="/build">Open Build workspace</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((v) => (
              <NestedCard key={v.id} className="flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3 px-1 pt-1">
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base font-semibold text-foreground">
                        {v.name}
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {[v.sector, v.stage, v.country].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <StatusIndicator label="Published" tone="emerald" className="shrink-0" />
                  </div>
                  <NestedInner>
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {v.tagline || "Approved DOT venture profile."}
                    </p>
                  </NestedInner>
                </div>

                <div className="flex items-center justify-between px-1 pt-1">
                  <span className="font-mono text-xs text-muted-foreground">/{v.slug}</span>
                  <Button variant="ghost" size="sm" className="h-9 text-primary" asChild>
                    <Link to="/venture/$slug" params={{ slug: v.slug }}>
                      View profile
                      <ArrowUpRight className="size-4" strokeWidth={1.75} />
                    </Link>
                  </Button>
                </div>
              </NestedCard>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
