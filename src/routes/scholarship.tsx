import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  Cpu,
  Factory,
  FileCheck2,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { DotBuildWaitlistFlow } from "@/components/site/DotBuildWaitlistFlow";
import { PackageValuationBreakdown } from "@/components/dot-build/PackageValuationBreakdown";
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
  SignPing,
  SignRegistry,
  SparkHallmark,
} from "@/components/dot/DotSymbols";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS,
  DOT_BUILD_DURATION_DAYS,
  DOT_BUILD_TARGET_BUILDERS,
  DOT_BUILD_VENTURE_APPLICATION_FEE_NGN,
  DOT_BUILD_VENTURE_APPLICATION_FEE_USD,
} from "@/lib/dot-build-package";
import { getDotBuildPackageConfigFn } from "@/lib/dot-build-waitlist.functions";
import type { DotBuildEntryRoute } from "@/lib/dot-build-waitlist";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/scholarship")({
  head: () => ({
    meta: [
      {
        title: "DOT BUILD 2027 — 10,000 Builders. 90 Days. | BUILD by DOT",
      },
      {
        name: "description",
        content:
          "DOT BUILD 2027 is a 90-day venture-building programme operated in BUILD by DOT — equipping 10,000 individual builders with structured courses, GRIOT AI, PING by DOT distribution, and execution discipline.",
      },
      {
        property: "og:title",
        content: "DOT BUILD 2027 — 10,000 Builders. 90 Days. Operated in BUILD by DOT.",
      },
      {
        property: "og:description",
        content:
          "Primarily virtual with physical partner hubs where available. Four premium founder courses, a 10-course library, GRIOT AI, Ping Builder Package, DOT DEMO, and an advanced pathway for up to 100 exceptional ventures.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DotBuild2027Page,
});

const FIVE_PILLARS = [
  {
    code: "01",
    label: "Capability",
    detail:
      "Four premium founder courses plus a separate 10-course specialist library designed around operational execution.",
  },
  {
    code: "02",
    label: "Technology",
    detail:
      "GRIOT AI access inside BUILD alongside Google AI Pro so builders research, architect, and ship faster.",
  },
  {
    code: "03",
    label: "Resources",
    detail:
      "Structured workspace tooling, venture dossiers, domain specialists, and physical partner hubs where available.",
  },
  {
    code: "04",
    label: "Execution",
    detail:
      "Weekly structured build sessions, graded assignments, and transparent progress tracking across 90 days.",
  },
  {
    code: "05",
    label: "Distribution",
    detail:
      "Ping Builder Package, live DOT DEMO showcase during the programme, and curated FINDR discovery.",
  },
] as const;

const TARGET_INDUSTRIES = [
  {
    label: "Energy & Oil and Gas",
    value: "Energy & Oil and Gas",
    focus: "Grid monitoring, field maintenance scheduling, asset telemetry & dispatch optimisation",
  },
  {
    label: "Manufacturing",
    value: "Manufacturing & Industrial",
    focus: "Production QA inspection, predictive maintenance, procurement & yield optimisation",
  },
  {
    label: "Agriculture & Food Production",
    value: "Agriculture & Food Production",
    focus: "Cold-chain loss reduction, input distribution, agronomy telemetry & off-take workflows",
  },
  {
    label: "Logistics & Transportation",
    value: "Logistics & Transportation",
    focus: "Fleet routing, customs/freight documentation, load matching & delivery visibility",
  },
  {
    label: "Healthcare",
    value: "Healthcare & Life Sciences",
    focus:
      "Clinical triage workflows, diagnostics operations, pharmacy inventory & claims processing",
  },
  {
    label: "Construction",
    value: "Construction & Built Environment",
    focus: "Material estimating, site progress verification, contractor scheduling & cost controls",
  },
  {
    label: "Financial & Business Infrastructure",
    value: "Financial & Business Infrastructure",
    focus:
      "Compliance automation, B2B reconciliation, underwriting workflows & SME back-office ops",
  },
  {
    label: "Warehousing & Storage",
    value: "Warehousing & Storage",
    focus:
      "Inventory tracking, demand forecasting, cold/dry storage utilisation & dispatch accuracy",
  },
  {
    label: "Other Commercially Relevant Sectors",
    value: "Other Commercial Sector",
    focus:
      "High-friction operational industries where AI delivers measurable throughput or cost gains",
  },
] as const;

const BUILD_SPRINTS = [
  {
    num: "01",
    window: "DAYS 1–30",
    title: "Discover, Validate & Architect",
    summary:
      "Pinpoint an operational industry bottleneck, validate with real users, and lock your technical roadmap.",
    bullets: [
      "Complete core founder coursework alongside weekly structured build sessions",
      "Map the current manual workflow and quantify real cost, error, or speed losses",
      "Validate pain points directly with operators and prospective customers",
      "Submit structured assignments and architecture blueprints tracked inside BUILD",
    ],
  },
  {
    num: "02",
    window: "DAYS 31–60",
    title: "Build, Integrate & Showcase at DOT DEMO",
    summary:
      "Ship working AI-enabled systems, iterate on live feedback, and step onto DOT DEMO during the cycle.",
    bullets: [
      "Engineer core software and applied AI workflows using GRIOT AI & specialist clinics",
      "Test prototypes with real operational users and measure concrete performance deltas",
      "Showcase live progress at DOT DEMO — a major mid-programme visibility milestone",
      "Capture evaluator, partner, and market feedback while weeks remain to strengthen execution",
    ],
  },
  {
    num: "03",
    window: "DAYS 61–90",
    title: "Pilot, Harden & Advance",
    summary:
      "Convert DOT DEMO feedback into field pilots, verified venture dossiers, and formal final evaluation.",
    bullets: [
      "Incorporate DOT DEMO feedback and run structured operational pilots where feasible",
      "Build verifiable traction snapshots and complete your canonical DOT venture dossier",
      "Activate distribution channels through Ping and publish reviewed profiles to FINDR",
      "Present completed evidence to human evaluators for the selective 100-venture advanced pathway",
    ],
  },
] as const;

const ADMISSION_STEPS = [
  {
    step: "01",
    title: "Free Waitlist",
    note: "Register free as an existing venture team (Route A) or individual builder (Route B).",
  },
  {
    step: "02",
    title: "Preliminary Review",
    note: "Human reviewers evaluate problem relevance, capability, and commitment.",
  },
  {
    step: "03",
    title: "Formal Invitation",
    note: "Shortlisted candidates receive invitations to complete formal onboarding.",
  },
  {
    step: "04",
    title: "Cohort Admission",
    note: "10,000 individual builders enter the cohort with optional mutual-consent team matching.",
  },
  {
    step: "05",
    title: "90-Day Cycle & DOT DEMO",
    note: "Execute structured sessions, showcase at DOT DEMO, and complete final evaluation.",
  },
] as const;

const FAQS = [
  {
    q: "Is the $100,000 stated inherent value a cash grant or a fee?",
    a: "Neither. The $100,000 figure is a programme-value proposition representing the integrated value of curriculum (four premium founder courses and a 10-course library), GRIOT AI access, Google AI Pro, Ping Builder Package, specialist sessions, execution infrastructure, and eligible partner hub resources across 90 days. It is NOT a cash grant paid to builders and NEVER a participation fee.",
  },
  {
    q: "How is DOT BUILD 2027 delivered — online or in person?",
    a: "DOT BUILD 2027 is primarily virtual so 10,000 individual builders can participate regardless of location through structured live sessions, assignments, and progress tracking inside BUILD. Physical partner hubs are made available in select locations where partner capacity is confirmed, rather than guaranteed in every city.",
  },
  {
    q: "What is included in the learning curriculum?",
    a: "Admitted builders receive four premium founder courses designed specifically for building AI-enabled operational ventures, plus separate access to a 10-course specialist builder library covering engineering, workflow design, commercial execution, and venture readiness.",
  },
  {
    q: "When does DOT DEMO happen?",
    a: "DOT DEMO is a major live showcase during the 90-day programme — not the end of the cycle. It gives teams structured momentum, public visibility, and direct feedback from evaluators and ecosystem partners while they still have sprint weeks left to harden pilots and complete final evaluation.",
  },
  {
    q: "What is the advanced pathway for up to 100 exceptional ventures?",
    a: "Up to 100 high-performing ventures that demonstrate strong operational execution, verified progress, and credible commercial readiness may be selected for a separate advanced pathway with a mixed-support structure. Selection is strictly merit-based and subject to formal review and agreements — never automatic upon admission.",
  },
  {
    q: "Who pays the $200 (₦300,000) venture application fee?",
    a: "Joining the waitlist is 100% free for everyone. Only existing venture teams (Route A) invited to the official venture application stage pay the $200 USD (or ₦300,000 in Nigeria) fee — charged once per venture, never per individual team member. Individual builders joining Route B contributor matching are not charged this fee.",
  },
  {
    q: "If I join as an individual builder (Route B), do I automatically receive equity?",
    a: "No. Team matching always requires mutual consent from both the individual builder and the venture lead, and forming a team inside BUILD does not automatically confer founder status, equity, or ownership rights. Any equity or compensation terms are agreed independently between team members.",
  },
] as const;

function DotBuild2027Page() {
  const waitlistSectionRef = useRef<HTMLElement | null>(null);
  const programmeSectionRef = useRef<HTMLElement | null>(null);
  const [activeSprint, setActiveSprint] = useState(0);
  const [selectedIndustry, setSelectedIndustry] = useState<string | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<DotBuildEntryRoute | null>(null);

  const packageQuery = useQuery({
    queryKey: ["dot-build-package-config"],
    queryFn: () => getDotBuildPackageConfigFn(),
    staleTime: 60_000,
  });

  const packageComponents = packageQuery.data?.components ?? DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS;

  function scrollToWaitlist(opts?: { industry?: string; route?: DotBuildEntryRoute }) {
    if (opts?.industry) setSelectedIndustry(opts.industry);
    if (opts?.route) setSelectedRoute(opts.route);
    waitlistSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function scrollToProgramme() {
    programmeSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />
      <SiteHeader />

      <main className="relative z-10 flex-1">
        {/* =========================================================
            1. HERO — CLEAR POSITIONING & VALUE PROPOSITION
           ========================================================= */}
        <section className="px-3 pb-12 pt-8 sm:px-6 sm:pt-12 lg:pb-16">
          <div className="mx-auto max-w-6xl">
            <div className="relative overflow-hidden rounded-[36px] border border-glass-border bg-glass-panel px-5 pb-10 pt-12 backdrop-blur-2xl sm:px-10 sm:pb-12 sm:pt-16 lg:px-14 lg:pt-20">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 hidden h-[340px] lg:block"
              >
                <div className="absolute left-[5%] top-[16%]">
                  <HeroPrismDiamond className="dot-float size-12 drop-shadow-[0_12px_18px_rgba(0,0,0,0.22)]" />
                </div>
                <div className="absolute left-[10%] top-[62%]">
                  <HeroCoalitionClover className="dot-float-slow size-14 drop-shadow-[0_14px_20px_rgba(0,0,0,0.18)]" />
                </div>
                <div className="absolute right-[7%] top-[36%]">
                  <HeroTrustFacet className="dot-float size-14 drop-shadow-[0_14px_20px_rgba(0,0,0,0.2)]" />
                </div>
              </div>

              <div className="relative z-10 mx-auto max-w-4xl text-center">
                <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-glass-border bg-glass-bg px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-foreground backdrop-blur-xl">
                  <LiveDotSign tone="volt" pulse />
                  <span>DOT BUILD 2027 · 90-Day Venture-Building Programme</span>
                  <SparkHallmark className="size-3 text-gold" />
                </div>

                <h1 className="relative mx-auto mt-6 font-display text-3xl font-extrabold leading-[1.03] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[3.5rem]">
                  <span className="block">10,000 Builders. 90 Structured Days.</span>
                  <span className="relative mt-1.5 inline-block text-primary">
                    From Isolated Ideas to Operational Ventures.
                    <EditorialStamp
                      topLine="Primarily Virtual"
                      bottomLine="+ Partner Hubs"
                      className="absolute -right-6 -top-9 hidden whitespace-nowrap 2xl:inline-flex"
                    />
                  </span>
                </h1>

                <p className="mx-auto mt-6 max-w-3xl text-base font-medium leading-relaxed text-foreground/90 sm:text-lg">
                  DOT BUILD 2027 equips <strong>10,000 individual builders</strong> with the
                  capability, technology, resources, execution discipline, and distribution needed
                  to build AI-enabled businesses that solve real industry problems.
                </p>

                <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  Backed by an integrated{" "}
                  <strong className="text-foreground">$100,000 stated inherent programme value</strong>{" "}
                  per participant (a programme-value proposition —{" "}
                  <strong className="text-foreground">not a cash grant and never a fee</strong>),
                  plus a selective advanced pathway for up to{" "}
                  <strong className="text-foreground">100 exceptional ventures</strong>.
                </p>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <TactileHeroButton onClick={() => scrollToWaitlist()}>
                    Join the Free Waitlist
                  </TactileHeroButton>
                  <button
                    type="button"
                    onClick={scrollToProgramme}
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-6 text-sm font-semibold text-foreground backdrop-blur-xl transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    <span>See How the 90 Days Work</span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>

                {/* Telemetry Strip */}
                <div className="mt-10 grid grid-cols-2 gap-3 border-t border-glass-border pt-7 sm:grid-cols-4">
                  {[
                    { k: DOT_BUILD_TARGET_BUILDERS.toLocaleString(), v: "Individual Builders" },
                    { k: `${DOT_BUILD_DURATION_DAYS} Days`, v: "Virtual + Partner Hubs" },
                    { k: "$100,000", v: "Stated Programme Value" },
                    { k: "Up to 100", v: "Advanced-Pathway Ventures" },
                  ].map((stat) => (
                    <div
                      key={stat.v}
                      className="rounded-2xl border border-glass-border bg-glass-bg/75 px-3.5 py-3 text-center backdrop-blur-md"
                    >
                      <p className="font-display text-xl font-extrabold tracking-[-0.025em] text-foreground sm:text-2xl tabular-nums">
                        {stat.k}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                        {stat.v}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-16 px-4 pb-20 sm:space-y-20 sm:px-6 lg:px-8">
          {/* =========================================================
              2. PAS: PROBLEM -> AGITATION -> SOLUTION
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="max-w-3xl space-y-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="emerald" />
                  <span>Why DOT BUILD 2027 Exists</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Talent Alone Does Not Build Enduring Companies.
                </h2>
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                {/* Problem */}
                <article className="flex flex-col justify-between rounded-[28px] border border-border bg-card p-6">
                  <div className="space-y-3">
                    <span className="inline-flex rounded-full border border-border bg-muted px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      01 · The Problem
                    </span>
                    <h3 className="font-display text-xl font-bold text-foreground">
                      Core industries still run on manual friction
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Energy, logistics, agriculture, manufacturing, healthcare, construction, and
                      business infrastructure lose massive productivity every day to manual
                      workflows — yet thousands of capable builders never convert technical skill
                      into real operating businesses.
                    </p>
                  </div>
                </article>

                {/* Agitation */}
                <article className="flex flex-col justify-between rounded-[28px] border border-gold/30 bg-card p-6">
                  <div className="space-y-3">
                    <span className="inline-flex rounded-full border border-gold/35 bg-gold/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-gold">
                      02 · Why Builders Stall
                    </span>
                    <h3 className="font-display text-xl font-bold text-foreground">
                      Fragmented courses and hype leave execution stranded
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Passive video playlists, shallow AI prompt wrappers, and isolated networking
                      rarely survive contact with real customers. When capability, AI technology,
                      structured execution, resources, and distribution are disconnected, strong
                      builders burn months without shipping verifiable proof.
                    </p>
                  </div>
                </article>

                {/* Solution */}
                <article className="flex flex-col justify-between rounded-[28px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_20px_44px_-24px_rgba(0,0,0,0.65)]">
                  <div className="space-y-3">
                    <span className="inline-flex rounded-full border border-bento-volt/35 bg-bento-volt/15 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-bento-volt">
                      03 · The DOT BUILD Solution
                    </span>
                    <h3 className="font-display text-xl font-bold text-white">
                      Five venture pillars united inside one 90-day engine
                    </h3>
                    <p className="text-sm leading-relaxed text-white/80">
                      DOT BUILD 2027 puts{" "}
                      <strong className="text-white">
                        capability, technology, resources, execution, and distribution
                      </strong>{" "}
                      in the same workspace — guiding 10,000 individual builders from validated
                      industry bottleneck to live demonstration and verifiable venture dossier.
                    </p>
                  </div>
                </article>
              </div>

              {/* Five Pillars Bar */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {FIVE_PILLARS.map((pillar) => (
                  <div
                    key={pillar.label}
                    className="rounded-[22px] border border-border bg-card/85 p-4"
                  >
                    <p className="font-mono text-[11px] font-bold text-primary">
                      {pillar.code} · {pillar.label}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {pillar.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              3. BAB: BEFORE -> BRIDGE -> AFTER TRANSFORMATION
             ========================================================= */}
          <RevealSection>
            <div className="dot-glass-panel rounded-[32px] p-6 sm:p-10">
              <div className="max-w-3xl space-y-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <TrendingUp className="size-3.5" />
                  <span>The 90-Day Builder Transformation</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Where You Start vs. What You Walk Out With.
                </h2>
              </div>

              <div className="mt-7 grid gap-5 lg:grid-cols-3">
                <div className="rounded-[24px] border border-border bg-card/90 p-5 space-y-3">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Before DOT BUILD
                  </p>
                  <ul className="space-y-2.5 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <XCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                      <span>Strong raw skill or industry insight, but no structured execution track</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <XCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                      <span>Disconnected AI tools, unvalidated assumptions, and scattered drafts</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <XCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                      <span>No credible showcase, peer accountability, or clear distribution path</span>
                    </li>
                  </ul>
                </div>

                <div className="rounded-[24px] border border-primary/35 bg-primary/[0.06] p-5 space-y-3">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                    The 90-Day DOT Bridge
                  </p>
                  <ul className="space-y-2.5 text-sm text-foreground">
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>Four premium founder courses + separate 10-course specialist library</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>Weekly structured build sessions, assignments &amp; progress tracking</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>GRIOT AI, Ping Builder Package, and live DOT DEMO showcase mid-cycle</span>
                    </li>
                  </ul>
                </div>

                <div className="rounded-[24px] border border-white/10 bg-bento-dark p-5 text-bento-dark-fg space-y-3">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-bento-volt">
                    After 90 Days
                  </p>
                  <ul className="space-y-2.5 text-sm text-white/85">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bento-volt" />
                      <span>A working AI-enabled product validated against a real industry workflow</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bento-volt" />
                      <span>An evidence-backed DOT venture dossier &amp; public visibility on FINDR</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bento-volt" />
                      <span>Eligibility for formal evaluation into the 100-venture advanced pathway</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              4. 90-DAY DELIVERY MODEL, CURRICULUM & DOT DEMO
             ========================================================= */}
          <section ref={programmeSectionRef} id="programme" className="scroll-mt-24 space-y-8">
            <RevealSection>
              <div className="space-y-6">
                <div className="max-w-3xl space-y-2.5">
                  <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                    <Globe className="size-3.5" />
                    <span>Delivery Model &amp; Structured Curriculum</span>
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                    Primarily Virtual at Scale. Grounded by Structured Execution.
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                    Designed for 10,000 individual builders to execute simultaneously online inside
                    BUILD, supplemented by physical partner hubs where confirmed capacity is
                    available.
                  </p>
                </div>

                {/* Curriculum & Operating Cadence Strip */}
                <div className="grid gap-4 md:grid-cols-3">
                  <article className="rounded-[24px] border border-border bg-card p-5 space-y-2.5">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-bento-dark text-bento-volt">
                      <BookOpen className="size-5" />
                    </span>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      4 Premium Founder Courses + 10-Course Library
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Four flagship founder courses guide the core 90-day venture build, paired
                      with a separate 10-course specialist library builders can draw from on demand.
                    </p>
                  </article>

                  <article className="rounded-[24px] border border-border bg-card p-5 space-y-2.5">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-bento-dark text-bento-volt">
                      <FileCheck2 className="size-5" />
                    </span>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      Build Sessions, Assignments &amp; Tracking
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Weekly structured build sessions, concrete sprint assignments, and milestone
                      progress tracking inside BUILD keep every builder moving toward verifiable
                      deliverables.
                    </p>
                  </article>

                  <article className="rounded-[24px] border border-border bg-card p-5 space-y-2.5">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-bento-dark text-bento-volt">
                      <Building2 className="size-5" />
                    </span>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      Virtual Core + Physical Partner Hubs
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Participation works end-to-end virtually from anywhere. In cities with
                      confirmed partner hub capacity, eligible builders may also access physical
                      workspace and community sessions.
                    </p>
                  </article>
                </div>

                {/* Interactive 3-Phase 90-Day Arc (accessible tab strip + cards, no giant <button> cards) */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-bold text-foreground">
                      The 90-Day Execution Cycle
                    </h3>
                    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="90-day phases">
                      {BUILD_SPRINTS.map((sprint, idx) => (
                        <button
                          key={sprint.window}
                          type="button"
                          role="tab"
                          aria-selected={activeSprint === idx}
                          onClick={() => setActiveSprint(idx)}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors",
                            activeSprint === idx
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {sprint.window}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-5 lg:grid-cols-3">
                    {BUILD_SPRINTS.map((sprint, idx) => {
                      const isActive = idx === activeSprint;
                      return (
                        <article
                          key={sprint.window}
                          onClick={() => setActiveSprint(idx)}
                          className={cn(
                            "flex h-full cursor-pointer flex-col justify-between rounded-[28px] border p-6 transition-all duration-300",
                            isActive
                              ? "-translate-y-1 border-primary/50 bg-bento-dark text-bento-dark-fg shadow-[0_22px_48px_-24px_rgba(0,0,0,0.75)]"
                              : "border-border bg-card/90 text-foreground hover:border-foreground/25",
                          )}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "inline-flex rounded-full border px-3 py-1 font-mono text-[11px] font-bold",
                                  isActive
                                    ? "border-bento-volt/35 bg-bento-volt/12 text-bento-volt"
                                    : "border-border bg-surface-elevated text-primary",
                                )}
                              >
                                {sprint.window}
                              </span>
                              <span
                                className={cn(
                                  "font-mono text-xs font-bold",
                                  isActive ? "text-gold" : "text-muted-foreground",
                                )}
                              >
                                Sprint {sprint.num}
                              </span>
                            </div>

                            <h4 className="mt-4 font-display text-xl font-extrabold tracking-[-0.02em]">
                              {sprint.title}
                            </h4>
                            <p
                              className={cn(
                                "mt-2 text-sm leading-relaxed",
                                isActive ? "text-white/80" : "text-muted-foreground",
                              )}
                            >
                              {sprint.summary}
                            </p>

                            <ul className="mt-4 space-y-2 border-t border-current/10 pt-4">
                              {sprint.bullets.map((b) => (
                                <li
                                  key={b}
                                  className={cn(
                                    "flex items-start gap-2 text-xs leading-relaxed",
                                    isActive ? "text-white/85" : "text-muted-foreground",
                                  )}
                                >
                                  <CheckCircle2
                                    className={cn(
                                      "mt-0.5 size-3.5 shrink-0",
                                      isActive ? "text-bento-volt" : "text-primary",
                                    )}
                                  />
                                  <span>{b}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>

                {/* DOT DEMO Mid-Programme Showcase Callout */}
                <div className="rounded-[28px] border border-primary/35 bg-card p-6 sm:p-8">
                  <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                    <div className="space-y-2.5 lg:col-span-8">
                      <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                        <LiveDotSign tone="emerald" />
                        <span>Major Mid-Programme Milestone</span>
                      </span>
                      <h3 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-foreground">
                        DOT DEMO Happens During the 90 Days — Not After It Ends.
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        Rather than waiting until Day 90 for a single graduation pitch,{" "}
                        <strong className="text-foreground">DOT DEMO</strong> serves as a major
                        showcase inside the programme cycle. Builders demonstrate working products,
                        receive real evaluator and ecosystem feedback, and use the remaining sprint
                        weeks to strengthen pilots, evidence, and commercialisation readiness before
                        final review.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-surface-elevated/60 p-4 text-xs text-muted-foreground lg:col-span-4 space-y-2">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground">
                        Why Mid-Cycle Showcase Works
                      </p>
                      <p>
                        • Forces working prototypes early instead of last-minute slides
                        <br />• Generates live feedback while teams can still iterate
                        <br />• Builds real market visibility via Ping &amp; FINDR before Day 90
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </RevealSection>
          </section>

          {/* =========================================================
              5. UNIFIED PLATFORM CAPABILITIES INSIDE DOT
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="max-w-3xl space-y-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <Sparkles className="size-3.5" />
                  <span>One Unified Platform</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Operated in BUILD by DOT — Connected to the DOT Ecosystem
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Every sprint deliverable, venture dossier, and learning module runs inside BUILD,
                  connected to specialized products across the wider DOT ecosystem.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    icon: Cpu,
                    name: "GRIOT AI",
                    role: "Embedded Intelligence",
                    desc: "AI-assisted industry research, workflow decomposition, product architecture, and readiness analysis connected directly to your BUILD workspace.",
                  },
                  {
                    icon: SignPing,
                    name: "PING by DOT",
                    role: "Communication & Distribution",
                    desc: "Reach collaborators, share structured progress updates, and distribute eligible venture milestones across the wider ecosystem.",
                  },
                  {
                    icon: SignFindr,
                    name: "FINDR Discovery",
                    role: "Reviewed Visibility",
                    desc: "Surface reviewed venture dossiers and eligible opportunities to qualified partners and investors under founder-controlled visibility tiers.",
                  },
                  {
                    icon: SignAurion,
                    name: "AURION Infrastructure",
                    role: "Wallet & Capital Rails",
                    desc: "Dedicated financial and capital infrastructure supporting verified wallet rails and formal institutional investment workflows.",
                  },
                ].map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <article
                      key={cap.name}
                      className="flex flex-col justify-between rounded-[24px] border border-border bg-card/90 p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex size-10 items-center justify-center rounded-xl bg-bento-dark text-bento-volt">
                            <Icon className="size-5" />
                          </span>
                          <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                            {cap.role}
                          </span>
                        </div>
                        <h3 className="mt-4 font-display text-base font-bold text-foreground">
                          {cap.name}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                          {cap.desc}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              6. THE $100,000 PROGRAMME VALUE BREAKDOWN
             ========================================================= */}
          <section id="package" className="scroll-mt-24 space-y-6">
            <RevealSection>
              <div className="max-w-3xl space-y-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-gold">
                  <LiveDotSign tone="volt" />
                  <span>Programme Resource Architecture</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  What Makes Up the $100,000 Programme Value
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Inspect each of the seven pillars available across the 90-day cycle, with clear
                  distinction between core inclusions, milestone-unlocked support, and
                  location-dependent partner hubs.
                </p>
              </div>

              <div className="mt-6">
                <PackageValuationBreakdown components={packageComponents} />
              </div>
            </RevealSection>
          </section>

          {/* =========================================================
              7. TARGET INDUSTRIES + EXECUTION STANDARD
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-2xl space-y-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                    <Factory className="size-3.5" />
                    <span>Target Operational Sectors</span>
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                    Real Industries — Never Shallow AI Wrappers
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground">
                  Select a sector below to pre-fill your waitlist profile.
                </p>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {TARGET_INDUSTRIES.map((sector) => {
                  const picked = selectedIndustry === sector.value;
                  return (
                    <button
                      key={sector.label}
                      type="button"
                      onClick={() => scrollToWaitlist({ industry: sector.value })}
                      className={cn(
                        "group flex flex-col justify-between rounded-[22px] border p-5 text-left transition-all duration-200 hover:-translate-y-0.5",
                        picked
                          ? "border-primary bg-primary/10 shadow-xs"
                          : "border-border bg-card/85 hover:border-primary/40",
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-foreground">
                            {sector.label}
                          </h3>
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                          {sector.focus}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              8. ENTRY ROUTES & TRANSPARENT FEE POLICY
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="max-w-3xl space-y-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <Users className="size-3.5" />
                  <span>Two Structured Entry Routes</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Enter With an Active Venture or as an Individual Builder
                </h2>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Route A */}
                <article className="flex flex-col justify-between rounded-[28px] border border-border bg-card p-6 sm:p-8">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs font-bold text-primary">
                        <Layers className="size-3.5" />
                        Route A · Existing Venture Teams
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        ${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} / ₦
                        {DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()} per venture when
                        invited
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-foreground">
                      Apply With Your Active Venture or Team
                    </h3>
                    <ul className="space-y-2.5 text-sm text-muted-foreground">
                      {[
                        "Define the operational industry bottleneck and proposed AI-enabled solution.",
                        "Outline current team roles and any complementary skills you want to add.",
                        "Join the waitlist free; the per-venture application fee applies only if invited to the formal stage — never per individual member.",
                      ].map((line) => (
                        <li key={line} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => scrollToWaitlist({ route: "existing_venture" })}
                    className="mt-6 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    <span>Join Waitlist via Route A</span>
                    <ArrowRight className="size-4" />
                  </button>
                </article>

                {/* Route B */}
                <article className="flex flex-col justify-between rounded-[28px] border border-gold/30 bg-bento-dark p-6 text-bento-dark-fg sm:p-8">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-bento-volt/35 bg-bento-volt/12 px-3 py-1 font-mono text-xs font-bold text-bento-volt">
                        <Users className="size-3.5" />
                        Route B · Individual Builders
                      </span>
                      <span className="font-mono text-xs font-semibold text-gold">
                        Free Contributor Matching Pool
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-white">
                      Register Your Skills &amp; Match With a Venture Team
                    </h3>
                    <ul className="space-y-2.5 text-sm text-white/80">
                      {[
                        "Register your technical, product, or operational skills and weekly availability.",
                        "Match with venture teams seeking complementary capabilities strictly through mutual consent.",
                        "Not charged the per-venture application fee to enter the contributor-matching pool.",
                      ].map((line) => (
                        <li key={line} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bento-volt" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-white/85">
                      <strong>Ownership Boundary:</strong> Team matching requires mutual consent and
                      does <strong>not</strong> automatically confer founder status, equity, or
                      ownership rights.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => scrollToWaitlist({ route: "individual_builder" })}
                    className="mt-6 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-bento-volt px-5 text-sm font-bold text-bento-volt-fg transition-opacity hover:opacity-90"
                  >
                    <span>Join Waitlist via Route B</span>
                    <ArrowRight className="size-4" />
                  </button>
                </article>
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              9. ADVANCED PATHWAY FOR UP TO 100 EXCEPTIONAL VENTURES
             ========================================================= */}
          <RevealSection>
            <div className="rounded-[32px] border border-gold/25 bg-bento-dark p-7 text-bento-dark-fg sm:p-10">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="space-y-4 lg:col-span-7">
                  <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/12 px-3.5 py-1 text-xs font-semibold text-gold">
                    <SignAurion className="size-3.5" />
                    <span>Selective Advanced Pathway · Up to 100 Ventures</span>
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-4xl">
                    Separate Mixed-Support Pathway for Up to 100 Exceptional Ventures
                  </h2>
                  <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                    Beyond the core 90-day cohort, up to{" "}
                    <strong className="text-white">100 standout ventures</strong> demonstrating
                    exceptional technical execution, pilot evidence, and commercial discipline may
                    be selected for an advanced pathway backed by a separate mixed-support
                    structure.
                  </p>
                  <p className="text-xs leading-relaxed text-white/65 sm:text-sm">
                    Advancement and any form of capital or post-programme support are strictly
                    selective — never an automatic entitlement of cohort admission — and remain
                    subject to formal evaluation, due diligence, and signed agreements.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
                  {[
                    { icon: SignRegistry, label: "Verified Venture Dossier" },
                    { icon: ShieldCheck, label: "Human Evaluation & Readiness" },
                    { icon: Compass, label: "Separate Mixed-Support Structure" },
                    { icon: SignAurion, label: "Formal Due Diligence & Terms" },
                  ].map((step) => {
                    const Icon = step.icon;
                    return (
                      <div
                        key={step.label}
                        className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4"
                      >
                        <Icon className="size-5 shrink-0 text-gold" />
                        <span className="text-xs font-semibold text-white/90">{step.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Concise 5-Stage Admission Overview */}
              <ol className="mt-8 grid gap-3 border-t border-white/10 pt-7 sm:grid-cols-2 lg:grid-cols-5">
                {ADMISSION_STEPS.map((item) => (
                  <li
                    key={item.step}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                  >
                    <span className="font-mono text-xs font-bold text-bento-volt">{item.step}</span>
                    <h3 className="mt-1.5 font-display text-sm font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-white/70">{item.note}</p>
                  </li>
                ))}
              </ol>
            </div>
          </RevealSection>

          {/* =========================================================
              10. FREQUENTLY ASKED QUESTIONS
             ========================================================= */}
          <RevealSection>
            <div className="mx-auto max-w-4xl space-y-6">
              <div className="space-y-2 text-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="emerald" />
                  <span>Programme Clarity</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
                  Frequently Asked Questions
                </h2>
              </div>

              <Accordion
                type="single"
                collapsible
                className="rounded-[26px] border border-border bg-card/90 px-5 sm:px-7"
              >
                {FAQS.map((item, idx) => (
                  <AccordionItem key={item.q} value={`faq-${idx}`}>
                    <AccordionTrigger className="py-5 text-left font-display text-base font-bold text-foreground hover:no-underline">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </RevealSection>

          {/* =========================================================
              11. FREE WAITLIST REGISTRATION (WAITLIST FLOW UNTOUCHED)
             ========================================================= */}
          <section id="waitlist" ref={waitlistSectionRef} className="scroll-mt-24 space-y-8">
            <RevealSection>
              <div className="dot-glass-panel rounded-[36px] px-5 py-10 sm:px-10 sm:py-14">
                <div className="mx-auto max-w-3xl space-y-4 text-center">
                  <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3.5 py-1.5 text-xs font-semibold text-foreground backdrop-blur-xl">
                    <LiveDotSign tone="volt" pulse />
                    <span>Free Waitlist · Preliminary Assessment</span>
                  </span>

                  <h2 className="font-display text-3xl font-extrabold leading-[1.04] tracking-[-0.03em] text-foreground sm:text-5xl">
                    Reserve Your Place on the DOT BUILD 2027 Waitlist.
                  </h2>

                  <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                    Register free for preliminary assessment — either as an{" "}
                    <strong>Existing Venture Team (Route A)</strong> or as an{" "}
                    <strong>Individual Builder seeking team matching (Route B)</strong>.
                  </p>

                  <div className="mx-auto max-w-2xl rounded-2xl border border-border/80 bg-card/80 px-4 py-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    <p>
                      <strong className="text-foreground">
                        Waitlist registration is 100% free.
                      </strong>{" "}
                      Only venture teams invited to the official venture application stage pay the{" "}
                      <strong className="text-foreground">
                        ${DOT_BUILD_VENTURE_APPLICATION_FEE_USD} (₦
                        {DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()} in Nigeria)
                        per-venture application fee
                      </strong>
                      . Individual builders entering contributor matching are not charged this fee.
                    </p>
                  </div>
                </div>

                <div className="mt-10">
                  <DotBuildWaitlistFlow
                    selectedIndustry={selectedIndustry}
                    selectedRoute={selectedRoute}
                  />
                </div>

                <div className="mt-10 flex flex-wrap items-center justify-center gap-3 border-t border-glass-border pt-7">
                  <DotCapsuleButton
                    to="/dot-build-programme"
                    variant="obsidian"
                    size="sm"
                    showArrow
                  >
                    Already registered? Open DOT BUILD Workspace
                  </DotCapsuleButton>
                  <DotCapsuleButton to="/platform" variant="glass" size="sm" showArrow>
                    Explore BUILD
                  </DotCapsuleButton>
                </div>
              </div>
            </RevealSection>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
