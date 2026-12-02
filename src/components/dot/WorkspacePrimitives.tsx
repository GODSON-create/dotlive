import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Lock, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Institutional Fintech & Marketplace Primitives for the DOT Application Transformation.
 * Translates the visual language of the 5 reference interfaces into DOT's OKLCH
 * dark-ink / alabaster design system (emerald + gold accents, strict tabular numerals,
 * nested corner-radius math, zero fabricated metrics, zero AI slop).
 */

/** Signature Obsidian Command Hero (Image 1 reference translated to DOT ink + emerald/gold depth) */
export function ObsidianCommandHero({
  eyebrow,
  badge,
  children,
  className,
}: {
  eyebrow?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[28px] border border-white/10 bg-hero-ink p-5 text-hero-ink-foreground shadow-lg sm:p-7",
        className,
      )}
    >
      {/* Subtle architectural ambient depth — strictly emerald + warm gold */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-gold/12 blur-3xl"
      />
      <div className="relative z-10 space-y-5">
        {(eyebrow || badge) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-hero-ink-muted">{eyebrow}</div>
            {badge && <div className="shrink-0">{badge}</div>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

/** Circular Quick-Action Button (Image 1 hero action bar) */
export function CircularActionButton({
  icon: Icon,
  label,
  onClick,
  to,
  disabled,
  locked,
  variant = "hero",
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  to?: string;
  disabled?: boolean;
  locked?: boolean;
  variant?: "hero" | "surface";
}) {
  const circleClass = cn(
    "relative flex size-12 items-center justify-center rounded-full transition-all duration-200",
    variant === "hero"
      ? disabled
        ? "border border-white/10 bg-white/5 text-hero-ink-muted/60"
        : "border border-white/15 bg-white text-hero-ink shadow-sm hover:scale-[1.04] hover:bg-primary hover:text-primary-foreground active:scale-95"
      : disabled
        ? "border border-border bg-muted/50 text-muted-foreground/60"
        : "border border-border bg-card text-foreground shadow-xs hover:border-primary/40 hover:bg-primary hover:text-primary-foreground active:scale-95",
  );

  const inner = (
    <>
      <span className={circleClass}>
        <Icon className="size-5" strokeWidth={1.85} />
        {locked && (
          <span
            title="Requires verified AURION connection"
            className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full border border-hero-ink bg-gold text-gold-foreground"
          >
            <Lock className="size-2.5" strokeWidth={2.2} />
          </span>
        )}
      </span>
      <span
        className={cn(
          "text-center text-[11px] font-medium leading-tight",
          variant === "hero"
            ? disabled
              ? "text-hero-ink-muted/70"
              : "text-hero-ink-foreground"
            : "text-foreground",
        )}
      >
        {label}
      </span>
    </>
  );

  if (to && !disabled) {
    return (
      <Link
        to={to}
        className="group flex flex-col items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl p-1"
      >
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled && !onClick}
      className="group flex flex-col items-center gap-2 rounded-2xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
    >
      {inner}
    </button>
  );
}

/** Vital / Readiness Banner Card (Image 3 vital score card translated to DOT emerald/gold) */
export function ReadinessScoreBanner({
  eyebrow,
  scoreDisplay,
  scoreSuffix,
  title,
  description,
  progressPercent,
  action,
  tone = "emerald",
}: {
  eyebrow: string;
  scoreDisplay: string;
  scoreSuffix?: string;
  title: string;
  description: string;
  progressPercent: number;
  action?: ReactNode;
  tone?: "emerald" | "gold";
}) {
  const clamped = Math.max(0, Math.min(100, progressPercent));
  return (
    <div className="overflow-hidden rounded-[24px] border border-border bg-card shadow-sm">
      <div
        className={cn(
          "flex items-center justify-between gap-4 px-5 py-4",
          tone === "emerald"
            ? "bg-primary/14 text-foreground dark:bg-primary/16"
            : "bg-gold/14 text-foreground dark:bg-gold/16",
        )}
      >
        <div className="min-w-0 space-y-1">
          <p
            className={cn(
              "text-xs font-semibold",
              tone === "emerald" ? "text-primary" : "text-gold",
            )}
          >
            {eyebrow}
          </p>
          <p className="font-display text-base font-semibold text-foreground">{title}</p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <span className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {scoreDisplay}
          </span>
          {scoreSuffix && (
            <span className="ml-1 text-xs font-medium text-muted-foreground">{scoreSuffix}</span>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                tone === "emerald" ? "bg-primary" : "bg-gold",
              )}
              style={{ width: `${clamped}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        {action && <div>{action}</div>}
      </div>
    </div>
  );
}

/** Tinted Metric Bento Tile (Image 1 2-column metric tiles with drill-down chevron) */
export function TintedBentoTile({
  label,
  value,
  meta,
  icon: Icon,
  tone = "neutral",
  to,
  onClick,
}: {
  label: string;
  value: string;
  meta?: string;
  icon: LucideIcon;
  tone?: "neutral" | "emerald" | "gold";
  to?: string;
  onClick?: () => void;
}) {
  const surface = cn(
    "group flex flex-col justify-between rounded-[22px] border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm",
    tone === "emerald" && "border-primary/20 bg-primary/[0.06] hover:border-primary/40",
    tone === "gold" && "border-gold/25 bg-gold/[0.07] hover:border-gold/45",
    tone === "neutral" && "border-border bg-card hover:border-foreground/20",
  );

  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-lg",
              tone === "emerald" && "bg-primary/15 text-primary",
              tone === "gold" && "bg-gold/15 text-gold",
              tone === "neutral" && "bg-muted text-foreground",
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.85} />
          </span>
          <span className="truncate text-xs font-medium text-muted-foreground">{label}</span>
        </div>
        {(to || onClick) && (
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            strokeWidth={1.75}
          />
        )}
      </div>
      <div className="mt-4">
        <p className="font-display text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {value}
        </p>
        {meta && <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>}
      </div>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={surface}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={surface}>
        {body}
      </button>
    );
  }
  return <div className={surface}>{body}</div>;
}

/** Seva Kogaev–inspired Grouped Settings Card & Row (Image 5) */
export function SettingsGroupCard({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <p className="px-1 text-xs font-medium text-muted-foreground">{title}</p>
      <div className="divide-y divide-border/70 overflow-hidden rounded-[22px] border border-border bg-card">
        {children}
      </div>
    </div>
  );
}

export function SettingsRow({
  icon: Icon,
  label,
  subtitle,
  rightSlot,
  onClick,
  to,
  destructive = false,
}: {
  icon: LucideIcon;
  label: string;
  subtitle?: string;
  rightSlot?: ReactNode;
  onClick?: () => void;
  to?: string;
  destructive?: boolean;
}) {
  const rowClass = cn(
    "flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/45",
    destructive && "text-destructive hover:bg-destructive/5",
  );

  const content = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            destructive
              ? "bg-destructive/10 text-destructive"
              : "bg-muted/70 text-foreground",
          )}
        >
          <Icon className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className={cn("truncate text-sm font-medium", destructive ? "text-destructive" : "text-foreground")}>
            {label}
          </p>
          {subtitle && (
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="shrink-0">
        {rightSlot ?? (
          <ChevronRight className="size-4 text-muted-foreground" strokeWidth={1.75} />
        )}
      </div>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={rowClass}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={rowClass}>
        {content}
      </button>
    );
  }
  return <div className={rowClass}>{content}</div>;
}

/**
 * Pure SVG Sparkline for real historical numeric series (Image 3).
 * Never fabricates random points: requires >= 2 real observations to draw a curve.
 */
export function RealDataSparkline({
  values,
  height = 56,
  tone = "emerald",
  className,
}: {
  values: number[];
  height?: number;
  tone?: "emerald" | "gold";
  className?: string;
}) {
  const width = 280;
  if (values.length < 2) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/25 px-3 text-xs text-muted-foreground",
          className,
        )}
        style={{ height }}
      >
        Trend curve appears after 2+ recorded events
      </div>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const padY = 6;
  const coords = values.map((v, idx) => {
    const x = (idx / (values.length - 1)) * width;
    const y = height - padY - ((v - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const strokeClass = tone === "emerald" ? "stroke-primary" : "stroke-gold";
  const fillClass = tone === "emerald" ? "fill-primary/12" : "fill-gold/12";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("w-full overflow-visible", className)}
      style={{ height }}
      role="img"
      aria-label="Real account activity trend"
    >
      <path d={areaPath} className={fillClass} />
      <path
        d={linePath}
        fill="none"
        className={strokeClass}
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={coords[coords.length - 1].x}
        cy={coords[coords.length - 1].y}
        r={3.5}
        className={tone === "emerald" ? "fill-primary" : "fill-gold"}
      />
    </svg>
  );
}
