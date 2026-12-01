import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Briefcase, Building2, Compass, Lock, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { getAurionIntegrationStatus } from "@/lib/feature-flags.functions";
import { AURION_PROJECT_REFERENCE } from "@/lib/aurion/config";
import {
  DarkHeroCard,
  PageHeader,
  StatusIndicator,
} from "@/components/dot/DotPrimitives";

export const Route = createFileRoute("/_authenticated/invest")({
  head: () => ({
    meta: [
      { title: "Invest & Capital Partners — DOT" },
      {
        name: "description",
        content: "Investor and Capital Partner workspaces powered by AURION inside DOT.",
      },
    ],
  }),
  component: InvestWorkspacePage,
});

function InvestWorkspacePage() {
  const { roles } = useAuth();
  const hasInvestorRole =
    roles.includes("investor") || roles.includes("admin") || roles.includes("super_admin");
  const hasPartnerRole =
    roles.includes("capital_partner") || roles.includes("admin") || roles.includes("super_admin");

  const aurionStatusFn = useServerFn(getAurionIntegrationStatus);
  const aurionStatus = useQuery({
    queryKey: ["aurion-integration-status"],
    queryFn: () => aurionStatusFn(),
  });

  return (
    <AppShell>
      <PageHeader
        eyebrow="Investment Infrastructure"
        title="Invest & Capital Partners"
        description="Investor eligibility, formal offerings, portfolio records, and Capital Partner deployments are owned by AURION and surfaced natively in DOT."
      />

      <DarkHeroCard className="mt-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <StatusIndicator
              label={
                aurionStatus.data?.state === "disabled"
                  ? "AURION Staged (Phase 3)"
                  : aurionStatus.data?.state ?? "Checking status"
              }
              tone="gold"
            />
            <h2 className="font-display text-xl font-semibold text-hero-ink-foreground sm:text-2xl">
              AURION canonical investor core
            </h2>
            <p className="max-w-xl text-sm text-hero-ink-muted">
              No synthetic portfolios, commitments, or unverified KYC statuses are shown in DOT.
              Investor eligibility and live participation activate once the AURION API contract (
              <span className="font-mono text-xs">{AURION_PROJECT_REFERENCE}</span>) is verified in
              Phase 3.
            </p>
          </div>
          <Button variant="default" className="h-11 shrink-0 px-5" asChild>
            <Link to="/findr">
              <Compass className="size-4" strokeWidth={1.75} />
              Browse FINDR
            </Link>
          </Button>
        </div>
      </DarkHeroCard>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="flex flex-col justify-between gap-5 rounded-[20px] border border-border bg-card p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Briefcase className="size-5 text-primary" strokeWidth={1.75} />
              <StatusIndicator
                label={hasInvestorRole ? "Role active" : "Verification required"}
                tone={hasInvestorRole ? "emerald" : "neutral"}
              />
            </div>
            <h3 className="pt-1 font-display text-lg font-semibold text-foreground">
              Investor Workspace
            </h3>
            <p className="text-sm text-muted-foreground">
              Manage your investment thesis, preferred sectors, saved FINDR opportunities, KYC
              eligibility, and AURION portfolio records.
            </p>
          </div>
          {hasInvestorRole ? (
            <Button variant="outline" className="w-fit" asChild>
              <Link to="/investor">
                Open Investor Portal
                <ArrowUpRight className="size-4" strokeWidth={1.75} />
              </Link>
            </Button>
          ) : (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Lock className="size-4 shrink-0 text-gold" strokeWidth={1.75} />
              <span>Investor onboarding & server-side eligibility verification launch in Phase 3.</span>
            </div>
          )}
        </section>

        <section className="flex flex-col justify-between gap-5 rounded-[20px] border border-border bg-card p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Building2 className="size-5 text-gold" strokeWidth={1.75} />
              <StatusIndicator
                label={hasPartnerRole ? "Authorized" : "Approval required"}
                tone={hasPartnerRole ? "emerald" : "neutral"}
              />
            </div>
            <h3 className="pt-1 font-display text-lg font-semibold text-foreground">
              Capital Partners Workspace
            </h3>
            <p className="text-sm text-muted-foreground">
              Mandate-aligned venture pipeline visibility, authorized data-room access, founder
              communication via Ping, and verified AURION deployment tracking.
            </p>
          </div>
          {hasPartnerRole ? (
            <Button variant="outline" className="w-fit" asChild>
              <Link to="/capital-partner">
                Open Capital Partner Portal
                <ArrowUpRight className="size-4" strokeWidth={1.75} />
              </Link>
            </Button>
          ) : (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-gold" strokeWidth={1.75} />
              <span>Capital Partner access requires administrative review and AURION verification.</span>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
