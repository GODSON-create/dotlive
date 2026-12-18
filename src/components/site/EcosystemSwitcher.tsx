import { Layers, Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { BRAND, ECOSYSTEM_PRODUCTS, type EcosystemProductStatus } from "@/lib/brand";
import { LiveDotSign } from "@/components/dot/DotSymbols";
import { cn } from "@/lib/utils";

const STATUS_BADGE: Record<
  EcosystemProductStatus,
  { label: string; className: string }
> = {
  "this-app": {
    label: "Current App",
    className: "border-bento-volt/40 bg-bento-volt text-bento-volt-fg font-bold",
  },
  connected: {
    label: "Separate App",
    className: "border-border bg-muted text-foreground font-semibold",
  },
  "powers-build": {
    label: "Integrated",
    className: "border-primary/30 bg-primary/10 text-primary font-semibold",
  },
  separate: {
    label: "Ecosystem",
    className: "border-border bg-muted text-muted-foreground font-medium",
  },
};

/**
 * DOT Ecosystem navigation switcher (§5).
 * Clarifies how BUILD by DOT, PING by DOT, GRIOT AI, and AURION connect within the
 * wider DOT ecosystem (operated by Avantage Group) without merging separate applications
 * or exposing unavailable products as fake links.
 */
export function EcosystemSwitcher({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="DOT Ecosystem products"
          title="DOT Ecosystem products"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border border-glass-border bg-glass-bg text-xs font-semibold text-muted-foreground backdrop-blur-xl transition-all duration-200 hover:border-foreground/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            compact ? "h-8 px-2.5" : "h-9 px-3",
            className,
          )}
        >
          <Layers className="size-3.5 text-primary" strokeWidth={1.85} />
          <span className={cn(compact && "hidden sm:inline")}>DOT Ecosystem</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[min(92vw,360px)] rounded-[24px] border border-border bg-card/98 p-4 shadow-xl backdrop-blur-2xl"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
              <LiveDotSign tone="volt" />
              {BRAND.ecosystemName} Ecosystem
            </span>
            <span className="text-[11px] text-muted-foreground">
              {BRAND.parentName}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Distinct products connected through one shared {BRAND.ecosystemName} identity.
          </p>
        </div>

        <ul className="mt-3 space-y-2" aria-label="DOT Ecosystem directory">
          {ECOSYSTEM_PRODUCTS.map((product) => {
            const badge = STATUS_BADGE[product.status];
            const isCurrent = product.status === "this-app";
            return (
              <li
                key={product.id}
                className={cn(
                  "rounded-[18px] border p-3 transition-colors",
                  isCurrent
                    ? "border-primary/35 bg-primary/[0.06]"
                    : "border-border/80 bg-surface-elevated/40",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {isCurrent && (
                      <Check className="size-3.5 shrink-0 text-primary" strokeWidth={2.4} />
                    )}
                    <span className="font-display text-sm font-bold tracking-[-0.015em] text-foreground">
                      {product.name}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                      badge.className,
                    )}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-foreground/85">{product.role}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                  {product.relationship}
                </p>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
