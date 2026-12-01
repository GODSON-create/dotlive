import { cn } from "@/lib/utils";

/**
 * Reimagined geometric signs, architectural emblems, and interactive tokens for DOT.
 * Custom-drawn vector primitives replacing generic stock icons across public surfaces.
 */

export function SparkHallmark({
  className,
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-4 shrink-0", className)}
    >
      <path
        d="M12 2.5C12.7 7.6 16.4 11.3 21.5 12C16.4 12.7 12.7 16.4 12 21.5C11.3 16.4 7.6 12.7 2.5 12C7.6 11.3 11.3 7.6 12 2.5Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Floating obsidian geometric diamond emblem (echoes template top-left anchor) */
export function HeroPrismDiamond({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className={cn("size-11", className)}>
      <rect
        x="11"
        y="11"
        width="34"
        height="34"
        rx="8"
        transform="rotate(-14 28 28)"
        fill="var(--bento-dark)"
        stroke="var(--glass-border)"
        strokeWidth="1.5"
      />
      <rect
        x="18"
        y="18"
        width="20"
        height="20"
        rx="5"
        transform="rotate(-14 28 28)"
        fill="none"
        stroke="var(--bento-volt)"
        strokeOpacity="0.65"
        strokeWidth="1.25"
      />
      <circle cx="28" cy="28" r="3.2" fill="var(--bento-volt)" />
    </svg>
  );
}

/** Floating 4-node coalition emblem (DOT × AURION × FINDR × Ping) */
export function HeroCoalitionClover({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 68 68" fill="none" aria-hidden="true" className={cn("size-14", className)}>
      <g transform="rotate(-12 34 34)">
        <circle cx="34" cy="20" r="11" fill="var(--bento-volt)" stroke="#111916" strokeWidth="1.8" />
        <circle cx="21" cy="34" r="11" fill="var(--bento-volt)" stroke="#111916" strokeWidth="1.8" />
        <circle cx="47" cy="34" r="11" fill="var(--bento-volt)" stroke="#111916" strokeWidth="1.8" />
        <path
          d="M34 39L28 54H40L34 39Z"
          fill="var(--bento-volt)"
          stroke="#111916"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="31" r="6" fill="var(--bento-volt)" />
        <circle cx="34" cy="30" r="3.2" fill="#111916" />
      </g>
    </svg>
  );
}

/** Floating faceted trust prism (echoes template right floating sky emblem) */
export function HeroTrustFacet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={cn("size-13", className)}>
      <g transform="rotate(14 32 32)">
        <path
          d="M32 10L50 22V37C50 46.5 41.8 52.8 32 56C22.2 52.8 14 46.5 14 37V22L32 10Z"
          fill="var(--bento-sky)"
          stroke="#101820"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M32 18L43 25.5V36C43 41.8 38.2 46 32 48.2"
          stroke="#FFFFFF"
          strokeOpacity="0.65"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M25.5 33.5L30 38L39.5 28.5"
          stroke="#101820"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/** Iconic kinetic DOT companion prism perched beside the centerpiece hero CTA */
export function HeroCompanionPrism({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 68 68" fill="none" aria-hidden="true" className={cn("size-14", className)}>
      {/* Subtle 3D offset base */}
      <path
        d="M36 9L57 32C60 35.5 58.6 41 54.4 42.5L46 45.4L49.5 56C50.4 58.6 48.4 61 45.8 61H27.2C24.6 61 22.6 58.6 23.5 56L27 45.4L18.6 42.5C14.4 41 13 35.5 16 32L36 9Z"
        fill="#0F1513"
        transform="translate(2.5, 3)"
        opacity="0.92"
      />
      {/* Sculpted architectural body — high-contrast alabaster across both Dark Ink and Light Mode */}
      <path
        d="M34 7L55 30C58 33.5 56.6 39 52.4 40.5L44 43.4L47.5 54C48.4 56.6 46.4 59 43.8 59H25.2C22.6 59 20.6 56.6 21.5 54L25 43.4L16.6 40.5C12.4 39 11 33.5 14 30L34 7Z"
        fill="#F4F8F5"
        stroke="#0F1513"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Precision orbital visor eyes */}
      <path
        d="M25.5 34.5C27 31.2 30.8 31.2 32 34.5"
        stroke="#0F1513"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M37 34.5C38.5 31.2 42.3 31.2 43.5 34.5"
        stroke="#0F1513"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Emerald core signal */}
      <circle cx="34.5" cy="23.5" r="3.2" fill="var(--bento-volt)" stroke="#0F1513" strokeWidth="1.4" />
      {/* Accent motion rays */}
      <path d="M57 18L63 14" stroke="var(--bento-sky)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M59.5 25L65 24" stroke="var(--bento-volt)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Kinetic dual-vector launch arrow that slides seamlessly on parent group hover */
export function KineticArrow({
  className,
  diagonal = false,
}: {
  className?: string;
  diagonal?: boolean;
}) {
  return (
    <span className={cn("relative inline-flex size-4 items-center justify-center overflow-hidden", className)}>
      <svg
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={cn(
          "size-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          diagonal
            ? "group-hover/btn:translate-x-4 group-hover/btn:-translate-y-4"
            : "group-hover/btn:translate-x-4",
        )}
      >
        {diagonal ? (
          <path
            d="M4.75 13.25L13.25 4.75M13.25 4.75H6.75M13.25 4.75V11.25"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M3.25 9H14.5M14.5 9L9.75 4.25M14.5 9L9.75 13.75"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      <svg
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={cn(
          "absolute inset-0 size-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          diagonal
            ? "-translate-x-4 translate-y-4 group-hover/btn:translate-x-0 group-hover/btn:translate-y-0"
            : "-translate-x-4 group-hover/btn:translate-x-0",
        )}
      >
        {diagonal ? (
          <path
            d="M4.75 13.25L13.25 4.75M13.25 4.75H6.75M13.25 4.75V11.25"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M3.25 9H14.5M14.5 9L9.75 4.25M14.5 9L9.75 13.75"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </span>
  );
}

/** Custom live indicator dot used inside minimalist capsule buttons & badges */
export function LiveDotSign({
  tone = "volt",
  pulse = false,
  className,
}: {
  tone?: "volt" | "emerald" | "ink" | "gold";
  pulse?: boolean;
  className?: string;
}) {
  const color =
    tone === "volt"
      ? "bg-bento-volt"
      : tone === "emerald"
        ? "bg-primary"
        : tone === "gold"
          ? "bg-gold"
          : "bg-current";

  return (
    <span className={cn("relative inline-flex size-2 shrink-0 items-center justify-center", className)}>
      {pulse && (
        <span
          aria-hidden="true"
          className={cn("dot-pulse-signal absolute inset-0 rounded-full", color)}
        />
      )}
      <span aria-hidden="true" className={cn("relative size-2 rounded-full", color)} />
    </span>
  );
}

/** Bespoke geometric domain signs replacing stock Lucide glyphs on public surfaces */
export function SignRegistry({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <path d="M12 3L21 7.8L12 12.6L3 7.8L12 3Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M3 12.4L12 17.2L21 12.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 17.4L12 20.4L17.5 17.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
    </svg>
  );
}

export function SignFindr({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M15.6 8.4L13.5 13.5L8.4 15.6L10.5 10.5L15.6 8.4Z" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function SignAurion({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <rect x="3" y="5" width="18" height="14" rx="4" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3 10H21" stroke="currentColor" strokeWidth="1.6" opacity="0.55" />
      <circle cx="16.5" cy="14.5" r="1.75" fill="currentColor" />
      <path d="M7 14.5H11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function SignPing({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <path
        d="M5 6.5C5 5.12 6.12 4 7.5 4H16.5C17.88 4 19 5.12 19 6.5V13.5C19 14.88 17.88 16 16.5 16H11L6.5 19.5V16H7.5C6.12 16 5 14.88 5 13.5V6.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="10" r="1.15" fill="currentColor" />
      <circle cx="12.5" cy="10" r="1.15" fill="currentColor" opacity="0.7" />
      <circle cx="15.5" cy="10" r="1.15" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

export function SignFoundry({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <path d="M12 3.5L20 8V16L12 20.5L4 16V8L12 3.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M12 3.5V12M12 12L20 8M12 12L4 8" stroke="currentColor" strokeWidth="1.5" opacity="0.55" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function SignVerifySeal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <path
        d="M12 3L19 6V11.8C19 16.3 15.9 19.9 12 21.2C8.1 19.9 5 16.3 5 11.8V6L12 3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M8.75 12.25L11 14.5L15.5 9.75" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SignSunCorona({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-4.5 shrink-0", className)}>
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 3V5.2M12 18.8V21M3 12H5.2M18.8 12H21M5.6 5.6L7.2 7.2M16.8 16.8L18.4 18.4M18.4 5.6L16.8 7.2M7.2 16.8L5.6 18.4"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SignMoonEclipse({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-4.5 shrink-0", className)}>
      <path
        d="M19.5 14.8A7.8 7.8 0 0 1 9.2 4.5A8 8 0 1 0 19.5 14.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function SignMenuLines({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5 shrink-0", className)}>
      <path
        d={open ? "M6 6L18 18" : "M4.5 8H19.5"}
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        className="transition-all duration-200"
      />
      <path
        d={open ? "M18 6L6 18" : "M8.5 16H19.5"}
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        className="transition-all duration-200"
      />
    </svg>
  );
}
