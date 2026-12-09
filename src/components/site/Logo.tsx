import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

/**
 * BUILD by DOT brand lockup:
 * Sculpted obsidian squircle bezel with a kinetic orbital aperture ring,
 * glowing emerald-volt nucleus, and gold meridian coordinate dot, followed by the
 * BUILD wordmark with a quiet "by DOT" ecosystem endorsement.
 */
export function Logo({
  className,
  to = "/",
  endorsement = true,
}: {
  className?: string;
  to?: string;
  /** Show the "by DOT" endorsement beside the BUILD wordmark. */
  endorsement?: boolean;
}) {
  return (
    <Link
      to={to}
      aria-label={BRAND.appFullName}
      className={cn(
        "group/logo inline-flex items-center gap-2.5 font-display focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full",
        className,
      )}
    >
      <span className="relative flex size-9 shrink-0 items-center justify-center rounded-[12px] border border-white/15 bg-bento-dark shadow-[0_6px_16px_-6px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.16)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/logo:scale-105">
        <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className="size-6">
          {/* Kinetic split orbital ring */}
          <g className="origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/logo:rotate-90">
            <path
              d="M16 4.5A11.5 11.5 0 0 1 27.5 16"
              stroke="var(--bento-volt)"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M16 27.5A11.5 11.5 0 0 1 4.5 16"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </g>
          {/* Core nucleus */}
          <circle
            cx="16"
            cy="16"
            r="4.2"
            fill="var(--bento-volt)"
            className="transition-transform duration-300 origin-center group-hover/logo:scale-110"
          />
          {/* North-east gold meridian beacon */}
          <circle cx="24" cy="8" r="1.8" fill="var(--gold)" />
        </svg>
      </span>
      <span className="flex items-baseline gap-1.5">
        <span className="text-[19px] font-extrabold tracking-[-0.03em] text-foreground">{BRAND.appName}</span>
        {endorsement ? (
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {BRAND.endorsement}
          </span>
        ) : (
          <span className="size-1.5 rounded-full bg-bento-volt transition-transform duration-300 group-hover/logo:scale-125" aria-hidden="true" />
        )}
      </span>
    </Link>
  );
}
