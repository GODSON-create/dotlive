import { useState } from "react";
import { Check, ChevronDown, Clock, Info, ShieldCheck, Sparkles, Building2 } from "lucide-react";
import {
  BENEFIT_TYPE_META,
  DOT_BUILD_VENTURE_APPLICATION_FEE_NGN,
  DOT_BUILD_VENTURE_APPLICATION_FEE_USD,
  computePackageValuationSummary,
  formatPackageUsd,
  type BenefitType,
  type DotBuildPackageComponent,
} from "@/lib/dot-build-package";
import { cn } from "@/lib/utils";

function benefitBadgeClasses(type: BenefitType): string {
  switch (type) {
    case "guaranteed":
      return "border-primary/35 bg-primary/12 text-primary";
    case "conditional":
      return "border-gold/40 bg-gold/12 text-gold";
    case "opportunity_based":
      return "border-border bg-surface-elevated/80 text-foreground";
  }
}

export function PackageValuationBreakdown({
  components,
  compact = false,
  className,
}: {
  components: readonly DotBuildPackageComponent[];
  compact?: boolean;
  className?: string;
}) {
  const [filterType, setFilterType] = useState<BenefitType | "all">("all");
  const [expandedKey, setExpandedKey] = useState<string | null>(
    compact ? null : (components[0]?.key ?? null),
  );

  const summary = computePackageValuationSummary(components);
  const visibleComponents =
    filterType === "all" ? components : components.filter((c) => c.benefitType === filterType);

  return (
    <div className={cn("space-y-6", className)}>
      {/* Summary Ledger Header */}
      <div className="rounded-[28px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_24px_54px_-28px_rgba(0,0,0,0.7)] sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="space-y-2.5 lg:col-span-7">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
              Avantage Group · Stated Development Package Ledger
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="font-display text-4xl font-extrabold tracking-[-0.035em] text-white sm:text-5xl tabular-nums">
                {formatPackageUsd(summary.targetPackageUsd)}
              </p>
              <span className="font-mono text-xs font-semibold text-bento-volt">
                stated package value / admitted builder
              </span>
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-white/75">
              This is the stated value of development resources and opportunities provided across
              the 90-day programme — <strong className="text-white">not a participation fee</strong>
              . Across {summary.builderCapacity.toLocaleString()} individual builders, this
              represents an aggregate stated development value of{" "}
              <strong className="text-gold">$1 billion</strong>.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                Approved Component Value
              </p>
              <p className="mt-1 font-display text-xl font-bold text-bento-volt tabular-nums">
                {formatPackageUsd(summary.approvedTotalUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-white/60">
                {summary.approvedComponentCount} of {components.length} line items finalised
              </p>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                Pending Internal Valuation
              </p>
              <p className="mt-1 font-display text-xl font-bold text-gold tabular-nums">
                {summary.pendingComponentCount} items
              </p>
              <p className="mt-0.5 text-[11px] text-white/60">
                Published only once approved internally
              </p>
            </div>
          </div>
        </div>

        {/* Filter bar by entitlement certainty */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `All Components (${components.length})` },
                {
                  id: "guaranteed",
                  label: `Guaranteed (${summary.countsByBenefitType.guaranteed})`,
                },
                {
                  id: "opportunity_based",
                  label: `Opportunity-Based (${summary.countsByBenefitType.opportunity_based})`,
                },
                {
                  id: "conditional",
                  label: `Conditional (${summary.countsByBenefitType.conditional})`,
                },
              ] as const
            ).map((tab) => {
              const active = filterType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "border-bento-volt bg-bento-volt text-bento-volt-fg"
                      : "border-white/15 bg-white/[0.05] text-white/80 hover:border-white/30 hover:text-white",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <p className="font-mono text-[11px] text-white/55">
            Excludes ${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} / ₦
            {DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()} venture application fee
          </p>
        </div>
      </div>

      {/* Component Rows */}
      <div className="space-y-3">
        {visibleComponents.map((item) => {
          const isOpen = expandedKey === item.key;
          const isApproved =
            item.valuationStatus === "approved" && typeof item.statedValueUsd === "number";

          return (
            <article
              key={item.key}
              className={cn(
                "overflow-hidden rounded-[22px] border transition-colors",
                isOpen
                  ? "border-primary/40 bg-card shadow-sm"
                  : "border-border bg-card/85 hover:border-foreground/20",
              )}
            >
              <button
                type="button"
                onClick={() => setExpandedKey(isOpen ? null : item.key)}
                aria-expanded={isOpen}
                className="flex w-full flex-col gap-3 p-5 text-left sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 font-mono text-sm font-bold text-primary">
                    {item.code}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-foreground">
                        {item.title}
                      </h3>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide",
                          benefitBadgeClasses(item.benefitType),
                        )}
                      >
                        {BENEFIT_TYPE_META[item.benefitType].shortLabel}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{item.subtitle}</p>
                    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                      <Clock className="size-3.5 text-primary/80" />
                      <span>Access window: {item.durationLabel}</span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-4 border-t border-border/60 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    {isApproved ? (
                      <>
                        <p className="font-display text-xl font-extrabold text-foreground tabular-nums">
                          {formatPackageUsd(item.statedValueUsd!)}
                        </p>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                          Intended Stated Value
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-mono text-xs font-bold uppercase tracking-wider text-gold">
                          Pending Internal Valuation
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Admin-configurable ledger item
                        </p>
                      </>
                    )}
                  </div>
                  <ChevronDown
                    className={cn(
                      "size-5 shrink-0 text-muted-foreground transition-transform duration-200",
                      isOpen && "rotate-180 text-primary",
                    )}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-border/70 bg-surface-elevated/35 px-5 pb-5 pt-4">
                  <div className="grid gap-4 lg:grid-cols-12">
                    <div className="space-y-2 lg:col-span-8">
                      <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        What Admitted Builders Receive
                      </p>
                      <ul className="space-y-2">
                        {item.deliverables.map((line) => (
                          <li
                            key={line}
                            className="flex items-start gap-2.5 text-sm text-foreground"
                          >
                            <Check
                              className="mt-0.5 size-4 shrink-0 text-primary"
                              strokeWidth={2.5}
                            />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-3 rounded-2xl border border-border/80 bg-card/90 p-4 lg:col-span-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                        {item.benefitType === "guaranteed" ? (
                          <ShieldCheck className="size-4 text-primary" />
                        ) : item.benefitType === "conditional" ? (
                          <Building2 className="size-4 text-gold" />
                        ) : (
                          <Sparkles className="size-4 text-primary" />
                        )}
                        <span>{BENEFIT_TYPE_META[item.benefitType].label}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.qualificationNote}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Transparent Audit Footnote */}
      <div className="flex items-start gap-3 rounded-[20px] border border-border bg-card/80 p-4 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-gold" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">
            Valuation Governance &amp; Separation Disclosure
          </p>
          <p>
            The $100,000 target package figure represents the stated value of integrated builder
            development resources across all seven categories — never a fee charged to builders.
            Where Avantage Group has not finalised an individual component&apos;s internal market
            valuation, that line item is transparently marked{" "}
            <strong className="text-foreground">Pending Internal Valuation</strong> rather than
            estimated or fabricated. The $200 (₦300,000) per-venture application fee is strictly
            excluded from this valuation.
          </p>
        </div>
      </div>
    </div>
  );
}
