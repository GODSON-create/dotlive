import { useState } from "react";
import { cn } from "@/lib/utils";
import { LiveDotSign, SparkHallmark } from "@/components/dot/DotSymbols";

const LIFECYCLE_FAN = [
  {
    code: "01",
    label: "Draft",
    note: "Structure your venture privately",
    bg: "from-[#1e2629] to-[#141a1d]",
    accent: "text-white/80",
    angle: "-rotate-[22deg] translate-y-6 -translate-x-2",
  },
  {
    code: "02",
    label: "Submit",
    note: "Prepare traction and pitch materials",
    bg: "from-[#1d3448] to-[#132230]",
    accent: "text-[#8ec5ff]",
    angle: "-rotate-[11deg] translate-y-2",
  },
  {
    code: "03",
    label: "Review",
    note: "Structured readiness and quality check",
    bg: "from-[#1b3d2f] to-[#11261e]",
    accent: "text-bento-volt",
    angle: "rotate-0 -translate-y-1",
  },
  {
    code: "04",
    label: "Approved",
    note: "Ready for curated market visibility",
    bg: "from-[#3a3019] to-[#231d0f]",
    accent: "text-[#f2cc6c]",
    angle: "rotate-[11deg] translate-y-2",
  },
  {
    code: "05",
    label: "Published",
    note: "Discoverable on FINDR",
    bg: "from-[#214524] to-[#122615]",
    accent: "text-bento-volt",
    angle: "rotate-[22deg] translate-y-6 translate-x-2",
  },
];

const VISIBILITY_TIERS = {
  public: {
    label: "Public",
    badge: "Open Profile",
    summary: "Share your venture story, sector, and stage openly while keeping sensitive records protected.",
    rows: [
      { field: "Company Overview", state: "Visible", open: true },
      { field: "Traction & Metrics", state: "Investor tier", open: false },
      { field: "Pitch Deck & Docs", state: "Investor tier", open: false },
    ],
  },
  investor: {
    label: "Investor",
    badge: "Verified Access",
    summary: "Give eligible investors structured access to traction snapshots, evidence, and pitch materials.",
    rows: [
      { field: "Company Overview", state: "Visible", open: true },
      { field: "Traction & Metrics", state: "Accessible", open: true },
      { field: "Pitch Deck & Docs", state: "Accessible", open: true },
    ],
  },
  private: {
    label: "Private",
    badge: "Team Only",
    summary: "Keep work-in-progress metrics, milestones, and drafts visible only to your authorised team.",
    rows: [
      { field: "Company Overview", state: "Team only", open: false },
      { field: "Traction & Metrics", state: "Private", open: false },
      { field: "Pitch Deck & Docs", state: "Private", open: false },
    ],
  },
} as const;

type TierKey = keyof typeof VISIBILITY_TIERS;

const ECOSYSTEM_NODES = [
  {
    id: "BUILD",
    code: "№1",
    role: "Structured venture development, co-founder collaboration, and milestones",
  },
  {
    id: "INTEL",
    code: "№2",
    role: "Business intelligence and operational readiness benchmarks",
  },
  {
    id: "FINDR",
    code: "№3",
    role: "Integrated venture and asset discovery marketplace inside BUILD",
  },
  {
    id: "CAPITAL",
    code: "№4",
    role: "Investor access, direct founder conversations, and capital workflows",
  },
] as const;

/**
 * Iconic 3-Card Contrasting Interactive Bento Showcase
 * Directly inspired by the attached template's Obsidian / Sculpted Neutral / Electric Volt triad,
 * rebuilt with 100% genuine DOT governance & architecture interactions.
 */
export function HeroBentoShowcase() {
  const [activeCard, setActiveCard] = useState(2);
  const [tier, setTier] = useState<TierKey>("investor");
  const [ecoIdx, setEcoIdx] = useState(0);

  const selectedFan = LIFECYCLE_FAN[activeCard] ?? LIFECYCLE_FAN[2];
  const selectedTier = VISIBILITY_TIERS[tier];
  const selectedEco = ECOSYSTEM_NODES[ecoIdx] ?? ECOSYSTEM_NODES[0];

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* CARD 1: Deep Carbon Obsidian — Interactive Radial Fanned Lifecycle Deck */}
      <article className="group relative flex min-h-[348px] flex-col justify-between overflow-clip rounded-[28px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_24px_48px_-24px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold tracking-tight text-white/90">
            <LiveDotSign tone="volt" />
            Venture Building
          </span>
          <h2 className="mt-4 font-display text-[26px] font-bold leading-[1.08] tracking-[-0.025em] text-white">
            Structured Progression
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/68">
            {selectedFan.code} · <span className="font-semibold text-white">{selectedFan.label}</span> — {selectedFan.note}
          </p>
        </div>

        {/* Interactive 5-Card Radial Fan rising cleanly without focus-scroll clipping */}
        <div className="relative -mx-2 mt-6 flex h-[150px] items-end justify-center pt-4 sm:-mx-3 sm:h-[156px]">
          <div className="relative flex items-end justify-center">
            {LIFECYCLE_FAN.map((item, idx) => {
              const isSelected = idx === activeCard;
              return (
                <button
                  key={item.code}
                  type="button"
                  onMouseEnter={() => setActiveCard(idx)}
                  onFocus={() => setActiveCard(idx)}
                  onClick={() => setActiveCard(idx)}
                  aria-label={`Inspect stage ${item.code} ${item.label}`}
                  className={cn(
                    "relative -mx-2.5 flex h-[120px] w-[70px] flex-col justify-between rounded-[16px] border bg-gradient-to-b p-2.5 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bento-volt sm:-mx-3.5 sm:h-[132px] sm:w-[92px] sm:rounded-[18px] sm:p-3",
                    item.bg,
                    item.angle,
                    isSelected
                      ? "z-20 -translate-y-5 scale-105 border-bento-volt shadow-[0_16px_30px_-10px_rgba(0,0,0,0.8)]"
                      : "z-10 border-white/15 opacity-88 hover:opacity-100",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn("font-mono text-[10px] font-semibold", item.accent)}>
                      {item.code}
                    </span>
                    <SparkHallmark className={cn("size-3", item.accent)} />
                  </div>
                  <div>
                    <p className="truncate font-display text-[11px] font-bold text-white sm:text-xs">
                      {item.label}
                    </p>
                    <span
                      className={cn(
                        "mt-1.5 block h-1 w-7 rounded-full sm:w-8",
                        isSelected ? "bg-bento-volt" : "bg-white/20",
                      )}
                    />
                  </div>
                </button>
              );
            })}
          </div>
          {/* Bottom horizon blend */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-bento-dark to-transparent" />
        </div>
      </article>

      {/* CARD 2: Sculpted Mineral Mist / Frosted Slate — Interactive Tilted Proof Card & Discs */}
      <article className="group relative flex min-h-[348px] flex-col justify-between overflow-clip rounded-[28px] border border-glass-border bg-bento-sculpted p-6 text-bento-sculpted-fg shadow-[0_24px_48px_-28px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
        {/* Top Row: Pill label + sculpted floating verification discs & tilted card */}
        <div className="relative flex items-start justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-bento-sculpted-fg/20 bg-card/75 px-3 py-1 text-[11px] font-semibold tracking-tight backdrop-blur-md">
            <LiveDotSign tone="emerald" />
            Controlled Sharing
          </span>

          {/* Stacked 3D governance discs (reimagining template chips as sculpted optical seals) */}
          <div className="relative -mr-3 -mt-3 h-24 w-32 select-none" aria-hidden="true">
            {/* Volt disc */}
            <div className="absolute right-0 top-0 flex size-14 items-center justify-center rounded-full border-2 border-[#121A17] bg-bento-volt shadow-[0_6px_0_0_#121A17] transition-transform duration-500 group-hover:rotate-12 group-hover:-translate-y-1">
              <div className="size-8 rounded-full border border-dashed border-[#121A17]/60" />
            </div>
            {/* Obsidian disc */}
            <div className="absolute right-8 top-6 flex size-14 items-center justify-center rounded-full border-2 border-white/25 bg-bento-dark shadow-[0_6px_0_0_#070a09] transition-transform duration-500 group-hover:-rotate-12">
              <div className="flex size-8 items-center justify-center rounded-full border border-dashed border-bento-volt/70 font-mono text-[8px] font-bold text-bento-volt">
                BUILD
              </div>
            </div>
          </div>
        </div>

        {/* Sculpted Tilted Interactive Visibility Proof Card */}
        <div className="relative my-3 rounded-[20px] border border-glass-border bg-card/92 p-4 text-card-foreground shadow-[0_14px_28px_-14px_rgba(0,0,0,0.22)] backdrop-blur-md transition-transform duration-300 group-hover:rotate-0 sm:-rotate-1">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
            <div className="flex items-center gap-1.5">
              {(["public", "investor", "private"] as TierKey[]).map((key) => {
                const active = tier === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTier(key)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-200",
                      active
                        ? "bg-bento-dark text-bento-volt shadow-sm"
                        : "bg-muted text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {VISIBILITY_TIERS[key].label}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[10px] font-semibold text-primary">
              {selectedTier.badge}
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5">
            {selectedTier.rows.map((row) => (
              <div
                key={row.field}
                className="flex items-center justify-between text-xs"
              >
                <span className="text-muted-foreground">{row.field}</span>
                <span
                  className={cn(
                    "font-mono text-[11px] font-medium transition-colors",
                    row.open ? "text-primary" : "text-muted-foreground/70",
                  )}
                >
                  {row.state}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-display text-[24px] font-bold leading-[1.1] tracking-[-0.025em]">
            Share with clarity.
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed opacity-75">
            {selectedTier.summary}
          </p>
        </div>
      </article>

      {/* CARD 3: Electric Emerald-Volt Accent — Interactive Isometric Ecosystem Block */}
      <article className="group relative flex min-h-[348px] flex-col justify-between overflow-clip rounded-[28px] border border-[#121A17]/20 bg-bento-volt p-6 text-bento-volt-fg shadow-[0_24px_48px_-24px_oklch(0.75_0.18_130/0.35)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-bento-volt-fg/30 bg-bento-volt-fg/[0.08] px-3 py-1 text-[11px] font-bold tracking-tight text-bento-volt-fg">
            <LiveDotSign tone="ink" />
            Integrated Platform
          </span>
          <h2 className="mt-4 font-display text-[26px] font-bold leading-[1.08] tracking-[-0.025em]">
            Build better. Build faster.
          </h2>
          <p className="mt-2 text-sm font-medium leading-relaxed text-bento-volt-fg/80">
            {selectedEco.role}
          </p>
        </div>

        {/* Interactive Isometric 3D Keycap + Sliding Obsidian Pill (mirroring template Card 3) */}
        <div className="relative mt-6 flex flex-col gap-3">
          <div className="relative flex items-center justify-between gap-2">
            {/* Obsidian pill stamp (DOT · OS №1) */}
            <div className="relative z-10 inline-flex items-center gap-2 rounded-full bg-[#111815] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:translate-x-1">
              <span className="font-mono tracking-tight">{selectedEco.id}</span>
              <span className="rounded-full bg-bento-volt px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#111815]">
                {selectedEco.code}
              </span>
            </div>

            {/* Sculpted Isometric 3D Monolith SVG */}
            <svg
              viewBox="0 0 118 88"
              fill="none"
              aria-hidden="true"
              className="h-20 w-28 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:scale-105"
            >
              {/* 3D extruded shadow underside */}
              <path
                d="M16 40L58 16L104 42L62 66L16 40Z"
                fill="#111815"
                transform="translate(0, 12)"
              />
              {/* Left side thickness */}
              <path
                d="M16 40V52L62 78V66L16 40Z"
                fill="#293E23"
                stroke="#111815"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Right side thickness */}
              <path
                d="M62 66V78L104 54V42L62 66Z"
                fill="#446936"
                stroke="#111815"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Crisp white-alabaster top architectural face */}
              <path
                d="M16 40L58 16L104 42L62 66L16 40Z"
                fill="#F7FAF6"
                stroke="#111815"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <text
                x="59"
                y="45"
                textAnchor="middle"
                fill="#111815"
                fontSize="11"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
              >
                {selectedEco.id}
              </text>
            </svg>
          </div>

          {/* Interactive system selector pills */}
          <div className="flex flex-wrap gap-1.5">
            {ECOSYSTEM_NODES.map((node, idx) => {
              const active = idx === ecoIdx;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setEcoIdx(idx)}
                  onMouseEnter={() => setEcoIdx(idx)}
                  className={cn(
                    "rounded-full border px-3 py-1 font-mono text-[11px] font-bold transition-all duration-200",
                    active
                      ? "border-[#111815] bg-[#111815] text-bento-volt shadow-sm"
                      : "border-[#111815]/25 bg-white/45 text-[#111815] hover:bg-white/75",
                  )}
                >
                  {node.id}
                </button>
              );
            })}
          </div>
        </div>
      </article>
    </div>
  );
}
