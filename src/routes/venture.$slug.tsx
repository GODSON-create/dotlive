import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { DotCapsuleButton } from "@/components/dot/DotButtons";
import { SignRegistry } from "@/components/dot/DotSymbols";
import { Button } from "@/components/ui/button";
import { formatUsdCompact } from "@/lib/constants";
import { getPublicVentureBySlugFn } from "@/lib/ventures.functions";
import { VENTURE_DOC_TYPE_LABELS, type VentureDocType } from "@/lib/ventures";
import { CardSkeleton, StatusIndicator } from "@/components/dot/DotPrimitives";

export const Route = createFileRoute("/venture/$slug")({
  head: () => ({
    meta: [
      { title: "Venture Profile — DOT" },
      {
        name: "description",
        content: "Published venture profile on DOT.",
      },
    ],
  }),
  component: PublicVentureProfile,
});

function PublicVentureProfile() {
  const { slug } = Route.useParams();
  const fetchVenture = useServerFn(getPublicVentureBySlugFn);

  const query = useQuery({
    queryKey: ["public-venture-by-slug", slug],
    queryFn: () => fetchVenture({ data: { slug } }),
  });

  if (query.isPending) {
    return (
      <div className="relative min-h-dvh px-4 py-10">
        <KineticBackdrop />
        <div className="mx-auto max-w-3xl space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (!query.data) {
    return (
      <div className="relative flex min-h-dvh flex-col text-foreground">
        <KineticBackdrop />
        <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
          <div className="dot-glass mx-auto flex h-14 max-w-4xl items-center justify-between rounded-full px-4">
            <Logo />
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <DotCapsuleButton to="/auth" variant="obsidian" size="sm">
                Sign in
              </DotCapsuleButton>
            </div>
          </div>
        </header>
        <main className="relative z-10 mx-auto flex max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <div className="dot-glass-panel w-full rounded-[32px] p-8 sm:p-10">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-bento-dark text-bento-volt">
              <SignRegistry className="size-6" />
            </span>
            <h1 className="mt-5 font-display text-2xl font-extrabold tracking-[-0.025em]">
              Venture profile unavailable
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              This venture is either not published yet, private, or does not exist.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <DotCapsuleButton to="/auth" variant="volt" size="md" showArrow>
                Sign in to DOT
              </DotCapsuleButton>
              <DotCapsuleButton to="/" variant="glass" size="md">
                Home
              </DotCapsuleButton>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const { venture, owner, contact, metrics, documents } = query.data;

  return (
    <div className="relative min-h-dvh text-foreground">
      <KineticBackdrop />
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="dot-glass mx-auto flex h-14 max-w-4xl items-center justify-between rounded-full px-4">
          <div className="flex items-center gap-2.5">
            <Link
              to="/findr"
              className="flex size-8 items-center justify-center rounded-full border border-glass-border bg-glass-bg text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Back to FINDR"
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} />
            </Link>
            <Logo />
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <DotCapsuleButton to="/auth" variant="obsidian" size="sm">
              Sign in
            </DotCapsuleButton>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        {/* Clean Venture Identity Sheet (Ref A + Ref D architecture) */}
        <section className="rounded-[24px] border border-border bg-hero-ink p-6 text-hero-ink-foreground">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              {venture.logo_url ? (
                <img
                  src={venture.logo_url}
                  alt={`${venture.name} logo`}
                  className="size-14 shrink-0 rounded-[14px] border border-white/15 object-cover"
                />
              ) : (
                <span className="flex size-14 shrink-0 items-center justify-center rounded-[14px] border border-white/15 bg-white/5 font-display text-lg font-semibold">
                  {venture.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 space-y-1.5">
                <StatusIndicator label="Published Venture Profile" tone="emerald" />
                <h1 className="font-display text-2xl font-semibold sm:text-3xl">{venture.name}</h1>
                <p className="text-sm text-hero-ink-muted">
                  {[venture.sector, venture.stage, venture.city, venture.country]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>
            {venture.website_url && (
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 border-white/15 bg-white/5 text-hero-ink-foreground hover:bg-white/10"
                asChild
              >
                <a href={venture.website_url} target="_blank" rel="noopener noreferrer">
                  <Globe className="size-4" strokeWidth={1.75} />
                  Website
                  <ExternalLink className="size-3.5" strokeWidth={1.75} />
                </a>
              </Button>
            )}
          </div>

          {venture.tagline && (
            <p className="mt-5 border-t border-white/10 pt-4 text-sm text-hero-ink-foreground/90">
              {venture.tagline}
            </p>
          )}
        </section>

        {/* Founder Attribution */}
        {owner && (
          <section className="flex items-center justify-between gap-4 rounded-[20px] border border-border bg-card p-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-elevated font-display text-sm font-semibold text-foreground">
                {(owner.name || "F").charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
                  <span>{owner.name || "DOT Founder"}</span>
                  {owner.verified && (
                    <CheckCircle2 className="size-4 shrink-0 text-gold" strokeWidth={1.75} />
                  )}
                </p>
                <p className="font-mono text-xs text-muted-foreground">{owner.dot_id}</p>
              </div>
            </div>
            {contact.email && (
              <Button variant="outline" size="sm" asChild>
                <a href={`mailto:${contact.email}`}>
                  <Mail className="size-4" strokeWidth={1.75} />
                  Contact
                </a>
              </Button>
            )}
          </section>
        )}

        {/* Public Description & Business Model */}
        {(venture.description || venture.business_model) && (
          <section className="space-y-4 rounded-[20px] border border-border bg-card p-5 sm:p-6">
            {venture.description && (
              <div>
                <h2 className="font-display text-base font-semibold text-foreground">Overview</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {venture.description}
                </p>
              </div>
            )}
            {venture.business_model && (
              <div className="border-t border-border pt-4">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  Business model
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {venture.business_model}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Public Traction Metrics (only public-tier rows returned by server) */}
        {metrics.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-foreground">
              Public traction snapshots
            </h2>
            <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
              {metrics.map((m) => (
                <div key={m.id} className="space-y-1.5 py-4">
                  <p className="font-display text-sm font-semibold text-foreground">
                    {m.period_label}
                  </p>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
                    {m.customers_count !== null && (
                      <span>
                        <span className="text-muted-foreground">Customers: </span>
                        <strong>{m.customers_count.toLocaleString()}</strong>
                      </span>
                    )}
                    {m.monthly_revenue_usd !== null && (
                      <span>
                        <span className="text-muted-foreground">Monthly revenue: </span>
                        <strong className="text-primary">
                          {formatUsdCompact(Number(m.monthly_revenue_usd))}
                        </strong>
                      </span>
                    )}
                    {m.operating_metric_label && m.operating_metric_value && (
                      <span>
                        <span className="text-muted-foreground">{m.operating_metric_label}: </span>
                        <strong>{m.operating_metric_value}</strong>
                      </span>
                    )}
                  </div>
                  {m.traction_summary && (
                    <p className="text-xs text-muted-foreground">{m.traction_summary}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Public Documents (only public-tier rows returned by server) */}
        {documents.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-foreground">
              Public documents
            </h2>
            <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{doc.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {VENTURE_DOC_TYPE_LABELS[doc.doc_type as VentureDocType] ?? doc.doc_type}
                      </p>
                    </div>
                  </div>
                  {doc.external_url && (
                    <Button variant="ghost" size="sm" asChild>
                      <a href={doc.external_url} target="_blank" rel="noopener noreferrer">
                        Open
                        <ExternalLink className="size-3.5" strokeWidth={1.75} />
                      </a>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Mandatory Honest Boundary Disclosure */}
        <footer className="flex items-start gap-2.5 rounded-[16px] border border-border bg-card p-4 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.75} />
          <p>
            This is a founder-submitted venture profile approved for public discovery on DOT. It
            does not imply investment approval, due diligence completion, financial endorsement, or
            an active AURION investment offering.
          </p>
        </footer>
      </main>
    </div>
  );
}
