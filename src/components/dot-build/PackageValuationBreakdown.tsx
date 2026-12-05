import { useState } from "react";
import { Building2, Check, ChevronDown, Clock, Info, ShieldCheck, Sparkles } from "lucide-react";
import {
  DOT_BUILD_VENTURE_APPLICATION_FEE_NGN,
  DOT_BUILD_VENTURE_APPLICATION_FEE_USD,
  computePackageValuationSummary,
  formatPackageUsd,
  type BenefitType,
  type DotBuildPackageComponent,
} from "@/lib/dot-build-package";
import { cn } from "@/lib/utils";

const PUBLIC_ACCESS_LABELS: Record<
  BenefitType,
  { badge: string; full: string; classes: string }
> = {
  guaranteed: {
    badge: "Core Inclusion",
    full: "Included for Admitted Builders",
    classes: "border-primary/35 bg-primary/12 text-primary",
  },
  opportunity_based: {
    badge: "Milestone-Based",
    full: "Unlocked Through Active Progress",
    classes: "border-border bg-surface-elevated/80 text-foreground",
  },
  conditional: {
    badge: "Location-Dependent",
    full: "Where Partner Hubs Are Available",
    classes: "border-gold/40 bg-gold/12 text-gold",
  },
};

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
      {/* Public Programme-Value Header */}
      <div className="rounded-[28px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_24px_54px_-28px_rgba(0,0,0,0.7)] sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="space-y-2.5 lg:col-span-7">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
              DOT BUILD 2027 · Integrated Programme Value
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="font-display text-4xl font-extrabold tracking-[-0.035em] text-white sm:text-5xl tabular-nums">
                {formatPackageUsd(summary.targetPackageUsd)}
              </p>
              <span className="font-mono text-xs font-semibold text-bento-volt">
                stated inherent value / participant
              </span>
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-white/78">
              This represents the combined programme value of curriculum, AI tooling, build
              infrastructure, specialist support, and distribution resources assembled across the
              90-day cycle —{" "}
              <strong className="text-white">
                not a cash grant and never a participation fee
              </strong>
              .
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
            <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                Cohort Scale
              </p>
              <p className="mt-1 font-display text-xl font-bold text-bento-volt tabular-nums">
                {summary.builderCapacity.toLocaleString()} Builders
              </p>
              <p className="mt-0.5 text-[11px] text-white/65">
                Individual builders across 90 days
              </p>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                Resource Pillars
              </p>
              <p className="mt-1 font-display text-xl font-bold text-gold tabular-nums">
                {components.length} Integrated Pillars
              </p>
              <p className="mt-0.5 text-[11px] text-white/65">
                Curriculum, AI, distribution &amp; hubs
              </p>
            </div>
          </div>
        </div>

        {/* Filter bar by access model */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `All Pillars (${components.length})` },
                {
                  id: "guaranteed",
                  label: `Core Inclusion (${summary.countsByBenefitType.guaranteed})`,
                },
                {
                  id: "opportunity_based",
                  label: `Milestone-Based (${summary.countsByBenefitType.opportunity_based})`,
                },
                {
                  id: "conditional",
                  label: `Location-Dependent (${summary.countsByBenefitType.conditional})`,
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
          <p className="font-mono text-[11px] text-white/60">
            Separate ${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} / ₦
            {DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()} venture application fee when
            invited
          </p>
        </div>
      </div>

      {/* Component Pillars */}
      <div className="space-y-3">
        {visibleComponents.map((item) => {
          const isOpen = expandedKey === item.key;
          const accessMeta = PUBLIC_ACCESS_LABELS[item.benefitType];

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
                          accessMeta.classes,
                        )}
                      >
                        {accessMeta.badge}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{item.subtitle}</p>
                    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                      <Clock className="size-3.5 text-primary/80" />
                      <span>{item.durationLabel}</span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-4 border-t border-border/60 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    {item.valuationStatus === "approved" &&
                    typeof item.statedValueUsd === "number" ? (
                      <>
                        <p className="font-display text-lg font-extrabold text-foreground tabular-nums">
                          {formatPackageUsd(item.statedValueUsd)}
                        </p>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                          Curriculum Allocation
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                          Included Pillar
                        </p>
                        <p className="text-[11px] text-muted-foreground">{accessMeta.badge}</p>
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
                        What Builders Access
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
                        <span>{accessMeta.full}</span>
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

      {/* Clear Programme Value Boundary Disclosure */}
      <div className="flex items-start gap-3 rounded-[20px] border border-border bg-card/80 p-4 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-gold" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">Programme Value vs. Cash Grant Clarity</p>
          <p>
            The $100,000 stated inherent value per participant reflects the integrated programme
            value of education, AI access, distribution tooling, specialist guidance, and eligible
            partner infrastructure over 90 days. It is{" "}
            <strong className="text-foreground">not a cash grant</strong> paid out to participants
            and <strong className="text-foreground">never a participation fee</strong>. Waitlist
            registration is free; the separate ${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} (₦
            {DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()} in Nigeria) fee applies once
            per invited existing venture team.
          </p>
        </div>
      </div>
    </div>
  );
}
