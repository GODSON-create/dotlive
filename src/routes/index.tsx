import { useState, type PointerEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { HeroBentoShowcase } from "@/components/site/HeroBentoShowcase";
import {
  DotCapsuleButton,
  EditorialStamp,
  RevealSection,
  TactileHeroButton,
} from "@/components/dot/DotButtons";
import {
  HeroCoalitionClover,
  HeroPrismDiamond,
  HeroTrustFacet,
  LiveDotSign,
  SignAurion,
  SignFindr,
  SignFoundry,
  SignPing,
  SignRegistry,
  SignVerifySeal,
  SparkHallmark,
} from "@/components/dot/DotSymbols";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DOT — Venture Building & Investment Platform" },
      {
        name: "description",
        content:
          "Build verifiable ventures, track AVA readiness, surface approved profiles on FINDR, and connect financial infrastructure through AURION and messaging through Ping.",
      },
      { property: "og:title", content: "DOT — Venture Building & Investment Platform" },
      {
        property: "og:description",
        content:
          "Build verifiable ventures, track AVA readiness, and connect with investors through FINDR.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const WORKSPACE_TABS = [
  {
    id: "build",
    num: "№01",
    label: "Founders · Build",
    icon: SignRegistry,
    headline: "Your canonical venture registry — built for real diligence.",
    summary:
      "Save drafts, invite co-founders with granular server-enforced roles, attach traction evidence and pitch decks, and move cleanly through audited review.",
    facts: [
      { k: "Access Control", v: "Owner · Co-Founder · Editor · Advisor" },
      { k: "Audit Trail", v: "Append-only immutable Postgres log" },
      { k: "Progression", v: "AVA Readiness & Builders Challenge" },
    ],
    ctaLabel: "Create your venture",
    ctaTo: "/start",
  },
  {
    id: "findr",
    num: "№02",
    label: "FINDR · Discovery",
    icon: SignFindr,
    headline: "Structured investor discovery with crystal-clear boundaries.",
    summary:
      "Approved DOT venture profiles surface alongside published AURION offerings — strictly separating public profiles from formal investment offerings.",
    facts: [
      { k: "Publication Gate", v: "Admin-reviewed before public listing" },
      { k: "Redaction", v: "Public · Verified Investor · Private" },
      { k: "Disclosure", v: "Zero implied endorsement or guarantees" },
    ],
    ctaLabel: "Explore investor access",
    ctaTo: "/investors",
  },
  {
    id: "aurion",
    num: "№03",
    label: "AURION · Capital",
    icon: SignAurion,
    headline: "Canonical financial infrastructure — zero duplicate ledgers.",
    summary:
      "Wallets, investor eligibility, capital partner records, and verified asset ledgers remain canonically owned by AURION and separated from non-cash DOT credits.",
    facts: [
      { k: "System of Record", v: "AURION canonical financial engine" },
      { k: "Credit Separation", v: "Non-cash DOT credits kept distinct" },
      { k: "Safety Guard", v: "Fail-closed feature-flagged adapters" },
    ],
    ctaLabel: "Review architecture",
    ctaTo: "/platform",
  },
  {
    id: "ping",
    num: "№04",
    label: "Ping · Comms",
    icon: SignPing,
    headline: "Direct messaging, media distribution, and live founder comms.",
    summary:
      "Ping powers conversations between founders and investors — and hosts education and media distribution so DOT stays sharply focused on venture execution.",
    facts: [
      { k: "Messaging Store", v: "Single Ping backend — zero duplication" },
      { k: "Media & Learning", v: "Handled natively on Ping" },
      { k: "Foundries", v: "ARISE cohorts & vetted communities" },
    ],
    ctaLabel: "Browse communities",
    ctaTo: "/communities",
  },
] as const;

const GOVERNANCE_STEPS = [
  {
    num: "№01",
    label: "Draft",
    rule: "Private to owners & invited team members",
    detail: "Capture venture identity, traction metrics, evidence links, and pitch decks safely.",
  },
  {
    num: "№02",
    label: "Submit",
    rule: "Server validates completeness & locks review columns",
    detail: "Direct client mutation of lifecycle columns is blocked by database trigger.",
  },
  {
    num: "№03",
    label: "Review",
    rule: "DOT reviewers inspect evidence & visibility tiers",
    detail: "Approve, request specific changes, or reject with written reviewer feedback.",
  },
  {
    num: "№04",
    label: "Publish",
    rule: "Visibility-redacted profile goes live on FINDR",
    detail: "Public visitors see only approved fields; verified investors see investor-tier data.",
  },
] as const;

function LandingPage() {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [activeTabId, setActiveTabId] = useState<(typeof WORKSPACE_TABS)[number]["id"]>("build");
  const [activeGovIdx, setActiveGovIdx] = useState(0);

  const activeTab = WORKSPACE_TABS.find((t) => t.id === activeTabId) ?? WORKSPACE_TABS[0];

  const handleHeroPointer = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
    setParallax({ x: nx, y: ny });
  };

  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />
      <SiteHeader />

      <main className="relative z-10 flex-1">
        {/* CENTER-STAGE TEMPLATE-INSPIRED HERO + 3-CARD INTERACTIVE BENTO */}
        <section
          onPointerMove={handleHeroPointer}
          onPointerLeave={() => setParallax({ x: 0, y: 0 })}
          className="relative px-3 pb-14 pt-8 sm:px-6 sm:pt-12 lg:pb-20"
        >
          <div className="mx-auto max-w-6xl">
            {/* Editorial Floating Stage */}
            <div className="relative overflow-hidden rounded-[36px] border border-glass-border bg-glass-panel px-4 pb-6 pt-12 backdrop-blur-2xl sm:px-8 sm:pb-8 sm:pt-16 lg:px-10 lg:pt-20">
              {/* Interactive Parallax Floating Geometric Symbols (negative space) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 hidden h-[360px] md:block"
              >
                {/* Top-left obsidian prism */}
                <div
                  className="absolute left-[7%] top-[18%] transition-transform duration-300 ease-out"
                  style={{
                    transform: `translate3d(${parallax.x * -22}px, ${parallax.y * -18}px, 0)`,
                  }}
                >
                  <HeroPrismDiamond className="dot-float size-12 drop-shadow-[0_12px_18px_rgba(0,0,0,0.22)]" />
                </div>

                {/* Mid-left volt 4-node coalition emblem */}
                <div
                  className="absolute left-[14%] top-[52%] transition-transform duration-300 ease-out"
                  style={{
                    transform: `translate3d(${parallax.x * 26}px, ${parallax.y * 20}px, 0)`,
                  }}
                >
                  <HeroCoalitionClover className="dot-float-slow size-15 drop-shadow-[0_14px_20px_rgba(0,0,0,0.18)]" />
                </div>

                {/* Precision compass sparks (left) */}
                <SparkHallmark className="absolute left-[18%] top-[28%] size-4 text-muted-foreground/55" />
                <SparkHallmark className="absolute left-[6%] top-[72%] size-4 text-primary/60" />

                {/* Right faceted trust prism */}
                <div
                  className="absolute right-[10%] top-[44%] transition-transform duration-300 ease-out"
                  style={{
                    transform: `translate3d(${parallax.x * -24}px, ${parallax.y * 22}px, 0)`,
                  }}
                >
                  <HeroTrustFacet className="dot-float size-14 drop-shadow-[0_14px_20px_rgba(0,0,0,0.2)]" />
                </div>

                {/* Precision compass sparks (right) */}
                <SparkHallmark className="absolute right-[15%] top-[20%] size-5 text-primary/65" />
                <SparkHallmark className="absolute right-[21%] top-[74%] size-3.5 text-muted-foreground/55" />
              </div>

              {/* Centered Monumental Typography */}
              <div className="relative z-10 mx-auto max-w-3xl text-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3.5 py-1.5 text-xs font-semibold tracking-tight text-foreground backdrop-blur-xl">
                  <LiveDotSign tone="volt" pulse />
                  <span>DOT × AURION × FINDR × Ping</span>
                </div>

                <h1 className="relative mx-auto mt-6 font-display text-[2.6rem] font-extrabold leading-[0.98] tracking-[-0.04em] text-foreground sm:text-[4rem] lg:text-[4.6rem]">
                  <span className="block">№1 Venture Building</span>
                  <span className="relative inline-block">
                    &amp; Capital Platform
                    <EditorialStamp
                      topLine="Verified Registry"
                      bottomLine="Zero noise!"
                      className="absolute -right-8 -top-7 hidden whitespace-nowrap sm:inline-flex lg:-right-28 lg:-top-3"
                    />
                  </span>
                </h1>

                <p className="mx-auto mt-5 max-w-xl text-sm font-medium leading-relaxed text-muted-foreground sm:text-base">
                  Build verifiable ventures, track AVA readiness, and connect with verified investors — free to start today.
                </p>

                {/* Centerpiece Double-Ring Tactile CTA + Companion Prism */}
                <div className="mt-8 flex flex-col items-center justify-center gap-4">
                  <TactileHeroButton to="/start">
                    Launch your venture
                  </TactileHeroButton>

                  <div className="flex flex-col items-center justify-center gap-2.5 text-xs text-muted-foreground sm:flex-row sm:gap-3">
                    <DotCapsuleButton to="/auth" variant="glass" size="sm" showArrow diagonal>
                      Open workspace
                    </DotCapsuleButton>
                    <span className="hidden h-3 w-px bg-border sm:inline-block" aria-hidden="true" />
                    <span className="inline-flex items-center justify-center gap-1.5 text-center font-medium">
                      <SignVerifySeal className="size-3.5 shrink-0 text-primary" />
                      <span>Server-enforced · No fabricated metrics</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* ICONIC 3-CARD CONTRASTING BENTO SHOWCASE (Directly inside the main hero stage) */}
              <div className="relative z-10 mt-12 sm:mt-14">
                <HeroBentoShowcase />
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE ARCHITECTURE EXPLORER (Glass Pill Switcher + Live Stage) */}
        <section className="px-3 py-12 sm:px-6 lg:py-16">
          <div className="mx-auto max-w-6xl">
            <RevealSection>
              <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-xl space-y-2.5">
                  <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary backdrop-blur-xl">
                    <LiveDotSign tone="emerald" />
                    Platform Architecture
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                    Four systems. Clear ownership. One minimalist experience.
                  </h2>
                </div>

                {/* Floating Glass Pill Switcher */}
                <div
                  role="tablist"
                  aria-label="DOT Ecosystem Systems"
                  className="dot-glass inline-flex max-w-full flex-wrap items-center gap-1 rounded-full p-1.5"
                >
                  {WORKSPACE_TABS.map((tab) => {
                    const active = tab.id === activeTab.id;
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTabId(tab.id)}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 sm:text-[13px]",
                          active
                            ? "bg-bento-dark text-bento-volt shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Icon className="size-3.5" />
                        <span>{tab.label.split(" · ")[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </RevealSection>

            {/* Interactive Active System Panel */}
            <RevealSection delayMs={80} className="mt-8">
              <div className="dot-glass-panel grid gap-8 overflow-hidden rounded-[32px] p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:p-10">
                <div className="space-y-5 lg:col-span-6">
                  <div className="inline-flex items-center gap-2.5">
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-bento-dark text-bento-volt">
                      <activeTab.icon className="size-5" />
                    </span>
                    <div>
                      <p className="font-mono text-[11px] font-bold text-primary">
                        {activeTab.num} · {activeTab.label}
                      </p>
                    </div>
                  </div>

                  <h3 className="font-display text-2xl font-bold leading-[1.12] tracking-[-0.025em] text-foreground sm:text-3xl">
                    {activeTab.headline}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {activeTab.summary}
                  </p>

                  <div className="pt-1">
                    <DotCapsuleButton
                      to={activeTab.ctaTo}
                      variant="volt"
                      size="md"
                      showArrow
                    >
                      {activeTab.ctaLabel}
                    </DotCapsuleButton>
                  </div>
                </div>

                {/* Right: Sculpted obsidian live boundary readout */}
                <div className="lg:col-span-6">
                  <div className="rounded-[24px] border border-white/10 bg-bento-dark p-5 text-bento-dark-fg shadow-[0_24px_48px_-24px_rgba(0,0,0,0.65)] sm:p-6">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                      <div className="flex items-center gap-2">
                        <LiveDotSign tone="volt" pulse />
                        <span className="font-mono text-xs font-semibold text-white">
                          {activeTab.label}
                        </span>
                      </div>
                      <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-bento-volt">
                        CANONICAL BOUNDARY
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {activeTab.facts.map((fact) => (
                        <div
                          key={fact.k}
                          className="flex flex-col justify-between gap-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 sm:flex-row sm:items-center"
                        >
                          <span className="text-xs text-white/60">{fact.k}</span>
                          <span className="font-mono text-xs font-semibold text-bento-volt">
                            {fact.v}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </RevealSection>
          </div>
        </section>

        {/* INTERACTIVE GOVERNANCE PROGRESSION TRACK */}
        <section className="px-3 py-12 sm:px-6 lg:py-16">
          <div className="mx-auto max-w-6xl">
            <RevealSection>
              <div className="max-w-xl space-y-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary backdrop-blur-xl">
                  <SignFoundry className="size-3.5" />
                  Venture Governance
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  From private draft to verified discovery.
                </h2>
              </div>
            </RevealSection>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {GOVERNANCE_STEPS.map((step, idx) => {
                const active = idx === activeGovIdx;
                return (
                  <RevealSection key={step.num} delayMs={idx * 60}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveGovIdx(idx)}
                      onFocus={() => setActiveGovIdx(idx)}
                      onClick={() => setActiveGovIdx(idx)}
                      className={cn(
                        "flex h-full w-full flex-col justify-between rounded-[26px] border p-6 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "-translate-y-1 border-[#121A17]/20 bg-bento-volt text-bento-volt-fg shadow-[0_20px_40px_-24px_oklch(0.75_0.18_130/0.45)]"
                          : "dot-glass-panel text-foreground hover:-translate-y-0.5",
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              "font-mono text-xs font-bold",
                              active ? "text-bento-volt-fg" : "text-primary",
                            )}
                          >
                            {step.num}
                          </span>
                          <SparkHallmark
                            className={cn(
                              "size-4 transition-transform duration-300",
                              active ? "rotate-45 text-bento-volt-fg" : "text-muted-foreground/45",
                            )}
                          />
                        </div>
                        <h3 className="mt-4 font-display text-xl font-bold tracking-[-0.02em]">
                          {step.label}
                        </h3>
                        <p
                          className={cn(
                            "mt-2 text-sm leading-relaxed",
                            active ? "text-bento-volt-fg/85" : "text-muted-foreground",
                          )}
                        >
                          {step.detail}
                        </p>
                      </div>

                      <div
                        className={cn(
                          "mt-5 border-t pt-3 font-mono text-[11px] font-semibold",
                          active
                            ? "border-bento-volt-fg/20 text-bento-volt-fg"
                            : "border-glass-border text-muted-foreground",
                        )}
                      >
                        {step.rule}
                      </div>
                    </button>
                  </RevealSection>
                );
              })}
            </div>
          </div>
        </section>

        {/* SCULPTED CLOSING OBSIDIAN STAGE */}
        <section className="px-3 pb-8 pt-6 sm:px-6 lg:pb-12">
          <div className="mx-auto max-w-6xl">
            <RevealSection>
              <div className="relative overflow-hidden rounded-[36px] border border-white/10 bg-bento-dark px-6 py-12 text-center text-bento-dark-fg shadow-[0_28px_60px_-24px_rgba(0,0,0,0.7)] sm:px-12 sm:py-16">
                <SparkHallmark className="pointer-events-none absolute left-8 top-8 size-6 text-bento-volt/45" />
                <SparkHallmark className="pointer-events-none absolute bottom-8 right-10 size-5 text-bento-sky/45" />

                <div className="relative z-10 mx-auto max-w-2xl">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold text-bento-volt">
                    <LiveDotSign tone="volt" pulse />
                    One ecosystem identity
                  </span>
                  <h2 className="mt-4 font-display text-3xl font-extrabold leading-[1.04] tracking-[-0.03em] text-white sm:text-5xl">
                    Start building your verified venture record today.
                  </h2>
                  <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-white/70 sm:text-base">
                    Create a draft venture, assign co-founder permissions, and prepare for FINDR discovery — free to join, zero fabricated metrics.
                  </p>
                  <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                    <TactileHeroButton to="/start" showCompanion={false}>
                      Create free account
                    </TactileHeroButton>
                    <DotCapsuleButton
                      to="/auth"
                      variant="glass"
                      size="lg"
                      showArrow
                      diagonal
                      className="border-white/18 bg-white/[0.07] text-white hover:bg-white/[0.14]"
                    >
                      Sign in
                    </DotCapsuleButton>
                  </div>
                </div>
              </div>
            </RevealSection>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
