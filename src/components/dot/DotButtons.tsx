import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import {
  HeroCompanionPrism,
  KineticArrow,
  LiveDotSign,
  SparkHallmark,
} from "./DotSymbols";

/**
 * Reimagined tactile buttons, editorial stamps, and scroll-reveal containers.
 */

export function TactileHeroButton({
  to,
  search,
  onClick,
  children,
  showCompanion = true,
  className,
}: {
  to?: string;
  search?: Record<string, string>;
  onClick?: () => void;
  children: ReactNode;
  showCompanion?: boolean;
  className?: string;
}) {
  const outerRingClass =
    "group/btn relative inline-flex cursor-pointer rounded-full border border-border/90 bg-glass-bg p-1.5 backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-bento-volt/60 hover:shadow-[0_14px_40px_-14px_oklch(0.875_0.185_130/0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  const innerPill = (
    <span className="relative inline-flex h-12 items-center gap-3 rounded-full border border-[#121A17]/80 bg-bento-volt px-7 text-[15px] font-bold tracking-[-0.01em] text-bento-volt-fg shadow-[0_3px_0_0_#101916,inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/btn:-translate-y-0.5 group-hover/btn:shadow-[0_5px_0_0_#101916,inset_0_1px_0_rgba(255,255,255,0.7)] group-active/btn:translate-y-0.5 group-active/btn:shadow-[0_1px_0_0_#101916] sm:h-13 sm:px-8 sm:text-base">
      <SparkHallmark className="size-3.5 text-bento-volt-fg/70 transition-transform duration-300 group-hover/btn:rotate-45" />
      <span>{children}</span>
      <KineticArrow className="text-bento-volt-fg" />
    </span>
  );

  return (
    <div className={cn("group/hero relative inline-flex items-center", className)}>
      {/* Outer concentric halo ring matching the attached template's double-ring pill geometry */}
      {to ? (
        <Link to={to} search={search} onClick={onClick} className={outerRingClass}>
          {innerPill}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={outerRingClass}>
          {innerPill}
        </button>
      )}

      {/* Interactive companion emblem perched cleanly beside the CTA */}
      {showCompanion && (
        <span
          aria-hidden="true"
          className="pointer-events-none -ml-4 mt-4 hidden transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/hero:-translate-y-1.5 group-hover/hero:rotate-6 sm:inline-flex"
        >
          <HeroCompanionPrism className="size-13 drop-shadow-[0_8px_14px_rgba(0,0,0,0.22)]" />
        </span>
      )}
    </div>
  );
}

export function DotCapsuleButton({
  to,
  search,
  children,
  variant = "glass",
  size = "md",
  pulseDot = false,
  diagonal = false,
  showArrow = false,
  onClick,
  className,
}: {
  to?: string;
  search?: Record<string, string>;
  children: ReactNode;
  variant?: "glass" | "obsidian" | "volt";
  size?: "sm" | "md" | "lg";
  pulseDot?: boolean;
  diagonal?: boolean;
  showArrow?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const styles = cn(
    "group/btn inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    size === "sm" && "h-9 px-4 text-xs",
    size === "md" && "h-10 px-5 text-sm",
    size === "lg" && "h-12 px-6 text-sm",
    variant === "glass" &&
      "border border-glass-border bg-glass-bg text-foreground backdrop-blur-xl hover:border-foreground/25 hover:bg-card/90 shadow-[inset_0_1px_0_var(--glass-highlight)]",
    variant === "obsidian" &&
      "border border-white/10 bg-bento-dark text-bento-dark-fg shadow-[0_6px_20px_-8px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] hover:-translate-y-px hover:bg-[#192023]",
    variant === "volt" &&
      "border border-[#101916]/75 bg-bento-volt text-bento-volt-fg shadow-[0_2px_0_0_#101916,inset_0_1px_0_rgba(255,255,255,0.55)] hover:-translate-y-px hover:shadow-[0_4px_0_0_#101916]",
    className,
  );

  const dotTone =
    variant === "obsidian" ? "volt" : variant === "volt" ? "ink" : "emerald";

  const inner = (
    <>
      <LiveDotSign tone={dotTone} pulse={pulseDot} />
      <span>{children}</span>
      {showArrow && <KineticArrow diagonal={diagonal} className="size-3.5" />}
    </>
  );

  if (to) {
    return (
      <Link to={to} search={search} onClick={onClick} className={styles}>
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={styles}>
      {inner}
    </button>
  );
}

/** Sculpted editorial tilted pill stamp (inspired by the template's headline annotation) */
export function EditorialStamp({
  topLine,
  bottomLine,
  className,
}: {
  topLine: string;
  bottomLine: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex flex-col items-start -rotate-3 select-none transition-transform duration-300 ease-out hover:rotate-0",
        className,
      )}
    >
      <span className="rounded-full border border-foreground/25 bg-card/95 px-2.5 py-0.5 text-[10px] font-semibold leading-tight tracking-tight text-foreground shadow-sm backdrop-blur-md">
        {topLine}
      </span>
      <span className="-mt-1 ml-4 rounded-full border border-foreground/25 bg-bento-volt px-2.5 py-0.5 text-[10px] font-bold leading-tight tracking-tight text-bento-volt-fg shadow-sm">
        {bottomLine}
      </span>
    </span>
  );
}

/** Smooth progressive viewport-aware entrance reveal (always visible in SSR / crawlers) */
export function RevealSection({
  children,
  delayMs = 0,
  className,
}: {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) return;

    setHidden(true);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHidden(false);
          observer.disconnect();
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -20px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={cn(
        "transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
        hidden ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100",
        className,
      )}
    >
      {children}
    </div>
  );
}
