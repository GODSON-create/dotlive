import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Reusable 20-Point Unslop UI primitives for DOT.
 * Enforces nested corner-radius math (#14), tabular numerals (#18),
 * consistent icon sizing/stroke (#12), clean spacing (#08), and accessible contrast (#15).
 */

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 space-y-1">
        {eyebrow && (
          <p className="text-xs font-medium text-muted-foreground">{eyebrow}</p>
        )}
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  actionLabel,
  actionTo,
  rightSlot,
  className,
}: {
  title: string;
  actionLabel?: string;
  actionTo?: string;
  rightSlot?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h2 className="font-display text-base font-semibold text-foreground sm:text-lg">{title}</h2>
      {actionLabel && actionTo ? (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <span>{actionLabel}</span>
          <ChevronRight className="size-4" strokeWidth={1.75} />
        </Link>
      ) : (
        rightSlot
      )}
    </div>
  );
}

/** Rule #14: outer radius 20px, inner padding 12px → inner blocks use 8px radius */
export function NestedCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[20px] border border-border bg-card p-3 sm:p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function NestedInner({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[8px] border border-border/80 bg-surface-elevated/60 p-3.5",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Signature Dark-Ink Architectural Hero Card (echoing Ref C without gradients/slop) */
export function DarkHeroCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[24px] border border-border bg-hero-ink p-5 text-hero-ink-foreground sm:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function MetricTile({
  label,
  value,
  meta,
  icon: Icon,
  accent = "default",
  mono = false,
  className,
}: {
  label: string;
  value: string;
  meta?: string;
  icon?: LucideIcon;
  accent?: "default" | "emerald" | "gold";
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("rounded-[16px] border border-border bg-card p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <Icon
            className={cn(
              "size-4 shrink-0",
              accent === "emerald" && "text-primary",
              accent === "gold" && "text-gold",
              accent === "default" && "text-muted-foreground",
            )}
            strokeWidth={1.75}
          />
        )}
      </div>
      <p
        className={cn(
          "mt-2.5 text-xl font-semibold text-foreground tabular-nums sm:text-2xl",
          mono ? "font-mono" : "font-display",
        )}
      >
        {value}
      </p>
      {meta && <p className="mt-1 truncate text-xs text-muted-foreground">{meta}</p>}
    </div>
  );
}

export type StatusTone = "neutral" | "emerald" | "gold" | "destructive";

const STATUS_DOT: Record<StatusTone, string> = {
  neutral: "bg-muted-foreground",
  emerald: "bg-primary",
  gold: "bg-gold",
  destructive: "bg-destructive",
};

const STATUS_TEXT: Record<StatusTone, string> = {
  neutral: "text-muted-foreground",
  emerald: "text-primary",
  gold: "text-gold",
  destructive: "text-destructive",
};

/** Rule #01: Clean semantic indicator strictly for real backend lifecycle/payment states */
export function StatusIndicator({
  label,
  tone = "neutral",
  className,
}: {
  label: string;
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", STATUS_TEXT[tone], className)}>
      <span className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[tone])} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SubNavTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel = "Section navigation",
  className,
}: {
  tabs: { value: T; label: string; count?: number }[];
  active: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex items-center gap-5 overflow-x-auto border-b border-border",
        className,
      )}
    >
      {tabs.map((tab) => {
        const selected = tab.value === active;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.value)}
            className={cn(
              "relative flex h-11 shrink-0 items-center gap-2 text-sm font-medium transition-colors",
              selected
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span className="text-xs text-muted-foreground tabular-nums">{tab.count}</span>
            )}
            {selected && (
              <span
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[20px] border border-dashed border-border bg-card px-6 py-12 text-center",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-6" strokeWidth={1.75} />
      </span>
      <h3 className="mt-4 font-display text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Rule #19: Layout-matched skeletons */
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-[20px] border border-border bg-card p-5 space-y-3", className)}>
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-full max-w-md" />
      <div className="pt-2">
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>
    </div>
  );
}

export function RowSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-4 w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}
