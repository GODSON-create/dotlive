import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  Factory,
  FileCheck2,
  Layers,
  ShieldCheck,
  Sparkles,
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
  SignFoundry,
  SignPing,
  SignRegistry,
  SignVerifySeal,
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
        title:
          "DOT BUILD 2027 — 10,000 Builders. 90 Days. $100,000 Builder Development Package | DOT",
      },
      {
        name: "description",
        content:
          "DOT BUILD 2027 is a 90-day programme equipping 10,000 individual builders to create AI-enabled businesses automating core industries, backed by a $100,000 stated Builder Development Package from Avantage Group.",
      },
      {
        property: "og:title",
        content:
          "DOT BUILD 2027 — 10,000 Builders. 90 Days. $100,000 Worth of Builder Development Value.",
      },
      {
        property: "og:description",
        content:
          "10,000 individual builders. 90 structured days. $100,000 stated development package value ($1B aggregate) — not a participation fee. Join the free waitlist.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DotBuild2027Page,
});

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
    title: "DISCOVER AND DESIGN",
    summary: "Validate an important operational bottleneck and architect a real solution.",
    bullets: [
      "Identify an important, high-friction industry problem",
      "Map the current operational process end to end",
      "Validate the pain point directly with operational customers",
      "Quantify current inefficiencies, delays, costs & opportunities",
      "Develop the solution concept & AI workflow design",
      "Produce a disciplined technical and commercial roadmap",
    ],
  },
  {
    num: "02",
    window: "DAYS 31–60",
    title: "BUILD AND TEST",
    summary: "Engineer the AI-enabled product and test it with real operational stakeholders.",
    bullets: [
      "Develop the core software, workflow, or technical system",
      "Integrate relevant AI capabilities cleanly into operations",
      "Test directly with real users or operational stakeholders",
      "Measure concrete performance, reliability & time/cost deltas",
      "Iterate and harden the product from live field feedback",
      "Document verified technical and commercial progress",
    ],
  },
  {
    num: "03",
    window: "DAYS 61–90",
    title: "DEPLOY AND DEMONSTRATE",
    summary: "Run structured pilots, assemble verifiable evidence, and present to evaluators.",
    bullets: [
      "Conduct operational pilots where feasible for your sector",
      "Demonstrate measurable results backed by real evidence",
      "Prepare grounded commercialisation & deployment plans",
      "Assemble the formal DOT venture dossier & evidence pack",
      "Present completed work to human programme evaluators",
      "Surface high-readiness ventures for investment consideration",
    ],
  },
] as const;

const ADMISSION_STEPS = [
  {
    step: "01",
    title: "Free waitlist registration",
    note: "Register as Route A (existing venture) or Route B (individual builder) at zero cost.",
  },
  {
    step: "02",
    title: "Preliminary assessment",
    note: "Evaluators review problem relevance, builder capabilities, and execution readiness.",
  },
  {
    step: "03",
    title: "Invitation to official application",
    note: "Qualified waitlist candidates receive an invitation to the formal stage.",
  },
  {
    step: "04",
    title: "Venture application",
    note: "Invited venture teams submit full venture dossiers ($200 / ₦300,000 per venture).",
  },
  {
    step: "05",
    title: "Human assessment & selection",
    note: "Human reviewers score feasibility, operational depth, and builder commitment.",
  },
  {
    step: "06",
    title: "Admission of individual builders",
    note: "Selected builders are formally admitted into the 10,000-builder 2027 cohort.",
  },
  {
    step: "07",
    title: "Team formation where required",
    note: "Individual builders match with ventures via skills alignment & mutual consent.",
  },
  {
    step: "08",
    title: "90-day programme participation",
    note: "Execute across Discover & Design, Build & Test, and Deploy & Demonstrate.",
  },
  {
    step: "09",
    title: "Final venture evaluation",
    note: "Ventures present dossiers, pilot evidence, and measurable progress to evaluators.",
  },
  {
    step: "10",
    title: "Investment consideration",
    note: "Selected ventures advance to seed investment review, due diligence & agreements.",
  },
] as const;

const RESOURCE_SUPPORT_CARDS = [
  {
    icon: SignVerifySeal,
    title: "DOT BUILD Education",
    tag: "Guaranteed · $10,000 Stated Value",
    body: "Complete business creation, industry problem mapping, AI integration, product build, and commercialisation curriculum.",
  },
  {
    icon: SparkHallmark,
    title: "GRIOT AI Premium (3 Months)",
    tag: "Guaranteed · AI Layer",
    body: "AI-assisted research, venture planning, product build, and operational analysis inside DOT — while humans retain admission and investment decisions.",
  },
  {
    icon: Cpu,
    title: "Google AI Pro (3 Months)",
    tag: "Guaranteed · Individual Subscription",
    body: "Individual Google AI Pro access for eligible premium Google AI tools. Distinct from Gemini API credits and distinct from GRIOT infrastructure.",
  },
  {
    icon: SignFoundry,
    title: "Industry Experts & Avantage Support",
    tag: "Opportunity-Based",
    body: "Domain practitioners aligned to your industry plus structured execution support from the Avantage team.",
  },
  {
    icon: SignPing,
    title: "DOT & Ping Visibility",
    tag: "Opportunity-Based",
    body: "Eligible venture spotlights, distribution across DOT and Ping networks, and showcase opportunities for completed work.",
  },
  {
    icon: Building2,
    title: "Conditional Physical Hubs",
    tag: "Conditional · Subject to Availability",
    body: "Potential access to physical development hubs, connectivity, and shared equipment where confirmed capacity is allocated.",
  },
] as const;

const FAQS = [
  {
    q: "Do admitted builders pay $100,000 to participate?",
    a: "No. The $100,000 figure is NEVER a participation fee. It is the stated value of the integrated Builder Development Package provided by Avantage Group across education, AI tooling, expert access, execution support, visibility, and conditional infrastructure. Across 10,000 admitted builders, that represents $1 billion in aggregate stated development value.",
  },
  {
    q: "Why are some package components marked 'Pending Internal Valuation'?",
    a: "Avantage Group refuses to fabricate market estimates for public display. DOT BUILD Education carries an approved intended stated value of $10,000; other components remain transparently marked Pending Internal Valuation in our configurable ledger until internal valuation sign-off is finalised.",
  },
  {
    q: "Who pays the $200 (₦300,000) venture application fee?",
    a: "Waitlist registration is completely free for everyone. Only existing venture teams invited to the official venture application stage pay the $200 USD (or ₦300,000 in Nigeria) fee — and it is charged once per venture, NOT per individual team member. Individual builders joining the Route B contributor-matching pool are NOT charged this fee to be matched. This fee is excluded from the $100,000 package and is completely separate from Ping Builder Plus subscriptions and DOT wallet credits.",
  },
  {
    q: "Is DOT BUILD 2027 for 10,000 companies or 10,000 individuals?",
    a: "10,000 individual builders. Builders enter either with an existing venture team (Route A) or as individual contributors who can be matched with venture teams based on complementary skills and availability (Route B).",
  },
  {
    q: "If I match with a venture team through Route B, do I automatically get equity or founder status?",
    a: "No. Team matching always requires mutual consent from both the individual builder and the venture team lead, and team formation through DOT does NOT automatically confer founder status, equity, or ownership rights. Any equity or compensation arrangement must be agreed independently between the parties.",
  },
  {
    q: "Is Google AI Pro the same as Gemini API credits or GRIOT AI?",
    a: "No. The package includes three months of an individual Google AI Pro subscription (giving personal access to eligible Google AI Pro services) AND separately three months of GRIOT AI Premium inside DOT. An individual Google AI Pro subscription is not Gemini API credits and is not GRIOT infrastructure.",
  },
  {
    q: "Is physical hub and equipment access guaranteed for every admitted builder?",
    a: "No. Physical hub, internet, and shared equipment access is strictly conditional on confirmed hub availability, location, and allocation capacity.",
  },
  {
    q: "Does every venture have to generate revenue in 90 days, and is seed investment guaranteed?",
    a: "Neither is forced or guaranteed. Ventures in heavy industries (such as energy, healthcare, construction, or manufacturing) are evaluated on the quality of validation, technical build, and pilot evidence appropriate to their sector and stage. Seed investment is selective for ventures that pass final evaluation and due diligence — never an automatic entitlement of admission.",
  },
] as const;

function DotBuild2027Page() {
  const waitlistSectionRef = useRef<HTMLElement | null>(null);
  const packageSectionRef = useRef<HTMLElement | null>(null);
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

  function scrollToPackage() {
    packageSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />
      <SiteHeader />

      <main className="relative z-10 flex-1">
        {/* =========================================================
            1. HERO SECTION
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
                <div className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-4 py-1.5 text-xs font-bold tracking-wider text-foreground uppercase backdrop-blur-xl">
                  <LiveDotSign tone="volt" pulse />
                  <span>DOT BUILD 2027 · Avantage Group</span>
                  <SparkHallmark className="size-3 text-gold" />
                </div>

                <h1 className="relative mx-auto mt-6 font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[3.55rem]">
                  <span className="block">10,000 BUILDERS. 90 DAYS.</span>
                  <span className="relative mt-1.5 inline-block text-primary">
                    $100,000 WORTH OF BUILDER DEVELOPMENT VALUE.
                    <EditorialStamp
                      topLine="Not a Fee"
                      bottomLine="Stated Value"
                      className="absolute -right-8 -top-8 hidden whitespace-nowrap xl:inline-flex"
                    />
                  </span>
                </h1>

                <p className="mx-auto mt-6 max-w-3xl text-base font-medium leading-relaxed text-foreground/90 sm:text-lg">
                  A 90-day programme identifying, equipping, and developing{" "}
                  <strong>10,000 individual builders</strong> to create AI-enabled businesses that
                  automate critical existing industries.
                </p>

                <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  Every admitted builder receives access to an integrated development package from
                  Avantage Group with a stated value of <strong>$100,000 per builder</strong> (
                  <strong>$1 billion</strong> aggregate stated package value across 10,000
                  builders). This is the value of development resources included —{" "}
                  <strong className="text-foreground">never a participation fee</strong>.
                </p>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <TactileHeroButton onClick={() => scrollToWaitlist()}>
                    Join the Free Waitlist
                  </TactileHeroButton>
                  <button
                    type="button"
                    onClick={scrollToPackage}
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-6 text-sm font-semibold text-foreground backdrop-blur-xl transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    <span>Inspect the $100,000 Package</span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>

                {/* Programme Telemetry Strip */}
                <div className="mt-10 grid grid-cols-2 gap-3 border-t border-glass-border pt-7 sm:grid-cols-4">
                  {[
                    { k: DOT_BUILD_TARGET_BUILDERS.toLocaleString(), v: "Individual Builders" },
                    { k: `${DOT_BUILD_DURATION_DAYS} Days`, v: "Structured Build Cycle" },
                    { k: "$100,000", v: "Stated Package Value / Builder" },
                    { k: "$1 Billion", v: "Aggregate Stated Value" },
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
              2. PROGRAMME OVERVIEW
             ========================================================= */}
          <RevealSection>
            <div className="dot-glass-panel grid gap-8 rounded-[32px] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-4 lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="emerald" />
                  <span>Programme Overview</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Built for 10,000 Individual Builders — Not 10,000 Slide Decks.
                </h2>
                <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                  DOT BUILD 2027 exists to move serious engineers, founders, domain specialists, and
                  operators from isolated ideas into operational AI-enabled businesses solving real
                  industry bottlenecks.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Because transformative ventures require multidisciplinary execution, admission is
                  structured around <strong>10,000 individual builders</strong> — entering either
                  inside existing venture teams or as individual contributors matched with ventures
                  by complementary skills and mutual consent.
                </p>
              </div>

              <div className="grid gap-3 lg:col-span-5">
                {[
                  {
                    label: "Who it admits",
                    value:
                      "10,000 individual builders across technical, operational & founder disciplines",
                  },
                  {
                    label: "What it produces",
                    value:
                      "AI-enabled businesses automating core operational industries with verifiable evidence",
                  },
                  {
                    label: "What backs every builder",
                    value:
                      "Avantage Group's $100,000 stated Builder Development Package across 90 days",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-white/10 bg-bento-dark p-4 text-bento-dark-fg"
                  >
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-gold">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm font-medium leading-snug text-white/90">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              3 & 4. THE $100,000 BUILDER DEVELOPMENT PACKAGE & BREAKDOWN
             ========================================================= */}
          <section ref={packageSectionRef} id="package" className="scroll-mt-24 space-y-8">
            <RevealSection>
              <div className="space-y-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-gold">
                  <LiveDotSign tone="volt" />
                  <span>The $100,000 Builder Development Package</span>
                </span>
                <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
                  <div className="space-y-3 lg:col-span-8">
                    <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                      An Integrated $100,000 Development Package — Never a Fee.
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                      Every admitted builder gains access to Avantage Group&apos;s seven-pillar
                      development package covering education, GRIOT AI Premium, Google AI Pro,
                      industry specialists, Avantage execution support, visibility, and conditional
                      physical hub infrastructure. Each line item below explicitly separates
                      guaranteed, conditional, and opportunity-based access — with unapproved
                      internal valuations marked transparently rather than invented.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-gold/30 bg-gold/10 p-4 text-xs leading-relaxed text-foreground lg:col-span-4">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-gold">
                      Clear Fee Distinction
                    </p>
                    <p className="mt-1">
                      Admitted builders do <strong>not</strong> pay $100,000. The $100,000 headline
                      is the stated value of included development resources ($1B across 10,000
                      builders).
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <PackageValuationBreakdown components={packageComponents} />
              </div>
            </RevealSection>
          </section>

          {/* =========================================================
              5. WHAT PARTICIPANTS WILL BUILD
             ========================================================= */}
          <RevealSection>
            <div className="grid gap-6 lg:grid-cols-12">
              <article className="rounded-[28px] border border-primary/30 bg-card p-6 sm:p-8 lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  <CheckCircle2 className="size-3.5" />
                  <span>What DOT BUILD 2027 Builds</span>
                </span>
                <h2 className="mt-4 font-display text-2xl font-extrabold tracking-[-0.025em] text-foreground sm:text-3xl">
                  AI-Enabled Businesses Solving Real Operational Problems
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Builders design, engineer, and pilot software and AI workflows embedded inside
                  high-value operational processes — targeting measurable improvements across:
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      k: "Productivity",
                      v: "Automating repetitive manual bottlenecks across field and office teams.",
                    },
                    {
                      k: "Cost Reduction",
                      v: "Cutting wastage, downtime, spoilage, reconciliation errors, and delays.",
                    },
                    {
                      k: "Operational Output",
                      v: "Increasing throughput, capacity utilisation, and verified quality control.",
                    },
                    {
                      k: "Service Delivery",
                      v: "Accelerating turnaround times, reliability, and customer responsiveness.",
                    },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="rounded-2xl border border-border bg-surface-elevated/45 p-4"
                    >
                      <p className="font-display text-sm font-bold text-foreground">{item.k}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.v}</p>
                    </div>
                  ))}
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-[28px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg sm:p-8 lg:col-span-5">
                <div className="space-y-4">
                  <span className="inline-flex items-center gap-2 rounded-full border border-destructive/40 bg-destructive/15 px-3 py-1 text-xs font-semibold text-destructive">
                    <XCircle className="size-3.5" />
                    <span>What We Avoid</span>
                  </span>
                  <h3 className="font-display text-2xl font-bold tracking-[-0.025em] text-white">
                    No Shallow AI Wrappers
                  </h3>
                  <p className="text-sm leading-relaxed text-white/75">
                    Generic prompt skins, repackaged chatbots, and unvalidated demo apps do not
                    transform industries. Evaluators prioritise deep workflow understanding, real
                    stakeholder validation, defensible technical execution, and measurable
                    operational evidence.
                  </p>
                </div>
                <div className="mt-6 rounded-2xl border border-white/12 bg-white/[0.04] p-4 text-xs leading-relaxed text-white/80">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-bento-volt">
                    Evaluation Principle
                  </p>
                  <p className="mt-1">
                    Ventures are judged on operational impact and quality of evidence appropriate to
                    their industry — not hype or vanity downloads.
                  </p>
                </div>
              </article>
            </div>
          </RevealSection>

          {/* =========================================================
              6. TARGET INDUSTRIES
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-2xl space-y-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                    <Factory className="size-3.5" />
                    <span>Target Automation Sectors</span>
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                    Industries Ready for Applied AI Automation
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground">
                  Select any sector to pre-fill your waitlist profile.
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
              7. THE 90-DAY PROGRAMME
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="max-w-3xl space-y-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="emerald" />
                  <span>90-Day Execution Architecture</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Three Structured 30-Day Execution Sprints
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Every venture progresses through disciplined milestones calibrated to its industry
                  and stage. DOT BUILD does not force artificial revenue inside 90 days — evaluators
                  assess the strength of operational validation, product build, and pilot evidence.
                </p>
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                {BUILD_SPRINTS.map((sprint, idx) => {
                  const isActive = idx === activeSprint;
                  return (
                    <button
                      key={sprint.window}
                      type="button"
                      onClick={() => setActiveSprint(idx)}
                      onMouseEnter={() => setActiveSprint(idx)}
                      className={cn(
                        "flex h-full w-full flex-col justify-between rounded-[28px] border p-6 text-left transition-all duration-300",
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
                            Phase {sprint.num}
                          </span>
                        </div>

                        <h3 className="mt-4 font-display text-xl font-extrabold tracking-[-0.02em]">
                          {sprint.title}
                        </h3>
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
                    </button>
                  );
                })}
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              8. HOW ADMISSION WORKS
             ========================================================= */}
          <RevealSection>
            <div className="rounded-[32px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg sm:p-10">
              <div className="max-w-3xl space-y-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-bento-volt">
                  <LiveDotSign tone="volt" />
                  <span>Transparent 10-Stage Admission &amp; Progression Journey</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-4xl">
                  How Admission &amp; Evaluation Work
                </h2>
                <p className="text-sm leading-relaxed text-white/75">
                  Every selection decision is made by human reviewers using structured criteria —
                  supported by DOT infrastructure, never delegated to automated black boxes.
                </p>
              </div>

              <ol className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {ADMISSION_STEPS.map((item) => (
                  <li
                    key={item.step}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                  >
                    <div>
                      <span className="font-mono text-xs font-bold text-gold">{item.step}</span>
                      <h3 className="mt-2 font-display text-sm font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-white/70">{item.note}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </RevealSection>

          {/* =========================================================
              9. INDIVIDUAL BUILDER & EXISTING VENTURE ENTRY ROUTES
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="max-w-3xl space-y-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <Users className="size-3.5" />
                  <span>Two Structured Entry Routes</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Enter as an Existing Venture Team or as an Individual Builder
                </h2>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Route A */}
                <article className="flex flex-col justify-between rounded-[28px] border border-border bg-card p-6 sm:p-8">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs font-bold text-primary">
                        <Layers className="size-3.5" />
                        Route A · Existing Venture Teams
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        $200 / ₦300k per venture (when invited)
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-foreground">
                      Apply With Your Active Venture or Team
                    </h3>
                    <ul className="space-y-2.5 text-sm text-muted-foreground">
                      {[
                        "Existing founders and venture teams define the operational industry problem being solved.",
                        "Identify core team members, responsibilities, and any complementary skill gaps.",
                        "Ventures undergo human assessment across technical depth and operational impact.",
                        "Application fee ($200 USD / ₦300,000 in Nigeria) applies once per venture if invited — never per individual member.",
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
                    <div className="flex items-center justify-between gap-2">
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
                        "Register your technical/operational skills, industry interests, experience, and weekly availability.",
                        "DOT surfaces suitable venture teams with complementary skill needs.",
                        "Express interest and form teams strictly through mutual consent and team-lead approval.",
                        "Not charged the per-venture application fee to join the contributor-matching pool.",
                      ].map((line) => (
                        <li key={line} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bento-volt" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-white/85">
                      <strong>Ownership &amp; Equity Disclosure:</strong> Team matching requires
                      mutual consent and does <strong>not</strong> automatically confer founder
                      status, equity, or ownership rights.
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
              10. APPLICATION REQUIREMENTS & TRANSPARENT FEE POLICY
             ========================================================= */}
          <RevealSection>
            <div className="dot-glass-panel grid gap-6 rounded-[30px] p-6 sm:p-9 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <FileCheck2 className="size-3.5" />
                  <span>Application Requirements</span>
                </span>
                <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-foreground sm:text-3xl">
                  What You Need to Apply &amp; Transparent Fee Rules
                </h2>
                <div className="grid gap-3 pt-2 sm:grid-cols-2">
                  <div className="rounded-2xl border border-border bg-card/85 p-4">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                      Route A Requirements
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                      <li>• Clearly defined operational industry problem</li>
                      <li>• Current team roles &amp; execution responsibilities</li>
                      <li>• Proposed AI-enabled solution &amp; business model</li>
                      <li>• Honest current technical/validation evidence</li>
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-border bg-card/85 p-4">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-gold">
                      Route B Requirements
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                      <li>• Verified technical, product, or domain skills</li>
                      <li>• Target industries &amp; past build/work portfolio</li>
                      <li>• Realistic weekly hours across the 90-day sprint</li>
                      <li>• Consent to mutual-approval team matching</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-bento-dark p-5 text-bento-dark-fg lg:col-span-5">
                <div className="space-y-2.5">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-gold">
                    Official Venture Application Fee
                  </p>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-display text-3xl font-extrabold text-white tabular-nums">
                      ${DOT_BUILD_VENTURE_APPLICATION_FEE_USD}
                    </span>
                    <span className="font-mono text-sm font-semibold text-bento-volt">
                      / ₦{DOT_BUILD_VENTURE_APPLICATION_FEE_NGN.toLocaleString()} (Nigeria)
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-white/75">
                    Charged <strong>once per venture</strong> only after invitation to the official
                    venture application stage — never per team member and never to individual
                    builders joining the contributor-matching pool.
                  </p>
                </div>
                <p className="mt-4 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-white/60">
                  Strictly separate from Ping Builder Plus subscriptions, DOT wallet credits, and
                  the $100,000 stated Builder Development Package.
                </p>
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              11. RESOURCES AND SUPPORT
             ========================================================= */}
          <RevealSection>
            <div className="space-y-6">
              <div className="max-w-3xl space-y-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <Sparkles className="size-3.5" />
                  <span>Ecosystem Infrastructure &amp; Support</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  Resources, Tools &amp; Operational Support
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {RESOURCE_SUPPORT_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.title}
                      className="flex flex-col justify-between rounded-[24px] border border-border bg-card/90 p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex size-10 items-center justify-center rounded-xl bg-bento-dark text-bento-volt">
                            <Icon className="size-5" />
                          </span>
                          <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                            {card.tag}
                          </span>
                        </div>
                        <h3 className="mt-4 font-display text-lg font-bold text-foreground">
                          {card.title}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                          {card.body}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              12. INVESTMENT OPPORTUNITIES
             ========================================================= */}
          <RevealSection>
            <div className="rounded-[32px] border border-gold/25 bg-bento-dark p-7 text-bento-dark-fg sm:p-10">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="space-y-4 lg:col-span-7">
                  <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/12 px-3.5 py-1 text-xs font-semibold text-gold">
                    <SignAurion className="size-3.5" />
                    <span>Seed Investment Consideration</span>
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-4xl">
                    Selective Seed Investment Pathway for Top Ventures
                  </h2>
                  <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                    DOT BUILD 2027 includes a pathway for selected ventures to be considered for
                    seed investment following final evaluation, venture dossier verification, and
                    formal investment due diligence.
                  </p>
                  <p className="text-xs leading-relaxed text-white/65 sm:text-sm">
                    Investment is never an automatic entitlement of programme admission. Final
                    cheque sizes, terms, and disbursement schedules are confirmed strictly through
                    formal investment review and signed agreements.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
                  {[
                    { icon: SignRegistry, label: "Venture Dossier & Evidence" },
                    { icon: ShieldCheck, label: "Investment Readiness Review" },
                    { icon: SignFindr, label: "Human Reviewer & Committee Scoring" },
                    { icon: SignAurion, label: "Formal Agreements & Disbursements" },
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
            </div>
          </RevealSection>

          {/* =========================================================
              13. FREQUENTLY ASKED QUESTIONS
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
              14. WAITLIST AND APPLICATION CTA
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
                    START YOUR DOT BUILD 2027 APPLICATION JOURNEY.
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
                        $200 (₦300,000 in Nigeria) per-venture application fee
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
                    Explore the DOT Platform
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
