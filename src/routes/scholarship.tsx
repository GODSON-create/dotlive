import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { DotBuildWaitlistFlow } from "@/components/site/DotBuildWaitlistFlow";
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

export const Route = createFileRoute("/scholarship")({
  head: () => ({
    meta: [
      {
        title:
          "DOT BUILD 2027 — 10,000 Builders. 90 Days. One Opportunity to Build. | DOT",
      },
      {
        name: "description",
        content:
          "DOT BUILD 2027 is a 90-day venture-building programme designed to select and support 10,000 builders with more than $10,000 in resource access and DOT's $1 million direct investment pool. Join the free waitlist.",
      },
      {
        property: "og:title",
        content: "DOT BUILD 2027 — 10,000 Builders. 90 Days. One Opportunity to Build.",
      },
      {
        property: "og:description",
        content:
          "Move beyond potential and into execution. Access $10,000+ in tailored venture resources, build across 90 days, showcase at DOT DEMO 2027, and compete for DOT's $1M direct investment pool.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "DOT BUILD 2027 — 10,000 Builders. 90 Days. One Opportunity to Build.",
      },
      {
        name: "twitter:description",
        content:
          "Your next chapter starts with what you build. Join the free waitlist for DOT BUILD 2027.",
      },
    ],
  }),
  component: DotBuild2027Page,
});

const FOCUS_INDUSTRIES = [
  { label: "Artificial Intelligence", value: "Artificial Intelligence" },
  { label: "Software", value: "Software & Cloud" },
  { label: "Agriculture", value: "Agriculture & Food Systems" },
  { label: "Healthcare", value: "Healthcare & Life Sciences" },
  { label: "Education", value: "Education & Skills" },
  { label: "Manufacturing", value: "Manufacturing & Industrial" },
  { label: "Energy", value: "Energy & Climate" },
  { label: "Finance", value: "Finance & Payments" },
  { label: "Logistics", value: "Logistics & Mobility" },
  { label: "Infrastructure", value: "Infrastructure & Real Assets" },
] as const;

const RESOURCE_PILLARS = [
  {
    title: "Practical education and specialist training.",
    icon: SignVerifySeal,
  },
  {
    title: "One-on-one educational and technical support.",
    icon: SignFoundry,
  },
  {
    title: "GRIOT AI and other AI tools.",
    icon: SparkHallmark,
  },
  {
    title: "Computing resources, software and technology infrastructure.",
    icon: SignRegistry,
  },
  {
    title: "DOT hubs, facilities and relevant equipment.",
    icon: SignFoundry,
  },
  {
    title: "Mentorship and expert guidance.",
    icon: SignVerifySeal,
  },
  {
    title: "Visibility through Ping and founder exposure through ARISE.",
    icon: SignPing,
  },
  {
    title: "Access to potential customers, suppliers, partners and investors.",
    icon: SignFindr,
  },
  {
    title: "Other resources identified through individual venture assessments.",
    icon: SignAurion,
  },
] as const;

const BUILD_SPRINTS = [
  {
    num: "01",
    window: "DAYS 01–30",
    title: "DISCOVER & DESIGN",
    desc: "Understand the problem, validate the opportunity, define the venture, establish feasibility and develop an execution roadmap.",
  },
  {
    num: "02",
    window: "DAYS 31–60",
    title: "BUILD & TEST",
    desc: "Develop products and prototypes, access technical resources, test with users, improve solutions and establish early commercial relationships.",
  },
  {
    num: "03",
    window: "DAYS 61–90",
    title: "DEPLOY & DEMONSTRATE",
    desc: "Deploy or pilot solutions, gather evidence, engage customers and partners, demonstrate progress and prepare for the next stage of venture development.",
  },
] as const;

const DEMO_DAYS = [
  {
    day: "DAY 1",
    title: "SHOWCASE",
    desc: "Exhibitions, product demonstrations, founder presentations and public engagement.",
    tone: "glass" as const,
  },
  {
    day: "DAY 2",
    title: "INVESTMENT & PARTNERSHIPS",
    desc: "Investor pitches, founder-investor meetings, business connections and strategic partnership opportunities.",
    tone: "obsidian" as const,
  },
  {
    day: "DAY 3",
    title: "FINALS, WINNERS & AWARDS",
    desc: "Final pitches, awards, founder recognition and the announcement of the 100 ventures selected for DOT's $10,000 direct investment.",
    tone: "volt" as const,
  },
] as const;

const PROGRESSION_PILLARS = [
  {
    num: "01",
    title: "Discover their potential",
    desc: "Identify their interests, capabilities, ambitions and opportunities.",
  },
  {
    num: "02",
    title: "Build their capabilities",
    desc: "Access education, practical training, AI tools, technology and resources.",
  },
  {
    num: "03",
    title: "Turn knowledge into execution",
    desc: "Develop ideas, build products, launch ventures and solve problems.",
  },
  {
    num: "04",
    title: "Access productive opportunities",
    desc: "Connect with founders, investors, operators, businesses, customers, suppliers and institutions.",
  },
  {
    num: "05",
    title: "Create and exchange value",
    desc: "Contribute skills, knowledge, capital, assets and execution capabilities.",
  },
  {
    num: "06",
    title: "Build economic ownership",
    desc: "Grow businesses, acquire assets, participate in ventures, generate income and expand ownership of productive economic activity.",
  },
] as const;

function DotBuild2027Page() {
  const waitlistSectionRef = useRef<HTMLElement | null>(null);
  const [activeSprint, setActiveSprint] = useState(0);
  const [selectedIndustry, setSelectedIndustry] = useState<string | null>(null);

  function scrollToWaitlist(industryPreselect?: string) {
    if (industryPreselect) {
      setSelectedIndustry(industryPreselect);
    }
    waitlistSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />
      <SiteHeader />

      <main className="relative z-10 flex-1">
        {/* =========================================================
            HERO — DOT BUILD 2027
           ========================================================= */}
        <section className="px-3 pb-12 pt-8 sm:px-6 sm:pt-12 lg:pb-16">
          <div className="mx-auto max-w-6xl">
            <div className="relative overflow-hidden rounded-[36px] border border-glass-border bg-glass-panel px-5 pb-10 pt-12 backdrop-blur-2xl sm:px-10 sm:pb-12 sm:pt-16 lg:px-14 lg:pt-20">
              {/* Architectural floating emblems matching DOT Home */}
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
                  <span>DOT BUILD 2027</span>
                  <SparkHallmark className="size-3 text-primary" />
                </div>

                <h1 className="relative mx-auto mt-6 font-display text-3xl font-extrabold leading-[1.01] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[3.75rem]">
                  <span className="block">10,000 BUILDERS. 90 DAYS.</span>
                  <span className="relative mt-1 inline-block">
                    ONE OPPORTUNITY TO BUILD.
                    <EditorialStamp
                      topLine="Free Waitlist"
                      bottomLine="2027 Cohort"
                      className="absolute -right-10 -top-7 hidden whitespace-nowrap xl:inline-flex"
                    />
                  </span>
                </h1>

                <p className="mx-auto mt-6 max-w-3xl text-base font-semibold leading-relaxed text-foreground sm:text-lg">
                  The next generation of ventures will not be built by ideas alone. They will be
                  built by people with the knowledge, technology, resources, infrastructure and
                  opportunities to turn those ideas into reality.
                </p>

                <div className="mx-auto mt-5 max-w-3xl space-y-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  <p>
                    DOT BUILD 2027 is a 90-day venture-building programme designed to select and
                    support 10,000 builders working on products, businesses, technologies and
                    solutions that can create meaningful economic value.
                  </p>
                  <p>
                    Whether you are developing your first product, building an early-stage company,
                    solving an important problem or taking an existing venture to its next stage,
                    DOT BUILD is an opportunity to move beyond potential and into execution.
                  </p>
                </div>

                <p className="mt-6 font-display text-lg font-extrabold tracking-[-0.02em] text-foreground sm:text-xl">
                  Your next chapter starts with what you build.
                </p>

                <div className="mt-8 flex flex-col items-center justify-center gap-4">
                  <TactileHeroButton onClick={() => scrollToWaitlist()}>
                    Join the free waitlist
                  </TactileHeroButton>
                </div>

                {/* Key Programme Highlights Strip */}
                <div className="mt-10 grid grid-cols-2 gap-3 border-t border-glass-border pt-7 sm:grid-cols-4">
                  {[
                    { k: "10,000", v: "Selected Builders" },
                    { k: "90 Days", v: "Structured Execution" },
                    { k: "$10,000+", v: "Resource Access Value" },
                    { k: "$1,000,000", v: "DOT Direct Investment Pool" },
                  ].map((stat) => (
                    <div
                      key={stat.v}
                      className="rounded-2xl border border-glass-border bg-glass-bg/70 px-3.5 py-3 text-center backdrop-blur-md"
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
              1. BUILD SOMETHING THAT MATTERS.
             ========================================================= */}
          <RevealSection>
            <div className="dot-glass-panel grid gap-8 rounded-[32px] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-4 lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="emerald" />
                  <span>Real Ventures · Real Industries</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  BUILD SOMETHING THAT MATTERS.
                </h2>
                <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                  We are bringing together ambitious builders, founders, technical talent,
                  innovators and problem-solvers to develop ventures across industries.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  From artificial intelligence and software to agriculture, healthcare, education,
                  manufacturing, energy, finance, logistics and infrastructure, DOT BUILD is
                  designed for people creating solutions to real problems.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  This is not simply an entrepreneurship course. It is a structured opportunity to
                  develop actual products, build businesses, test solutions, access productive
                  resources and establish relationships that can move ventures forward.
                </p>
              </div>

              <div className="rounded-[26px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_20px_44px_-24px_rgba(0,0,0,0.65)] lg:col-span-5">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-bento-volt">
                  Cross-Industry Execution · Select Your Sector
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {FOCUS_INDUSTRIES.map((sector) => {
                    const isPicked = selectedIndustry === sector.value;
                    return (
                      <button
                        key={sector.label}
                        type="button"
                        onClick={() => scrollToWaitlist(sector.value)}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200",
                          isPicked
                            ? "border-bento-volt bg-bento-volt text-bento-volt-fg"
                            : "border-white/15 bg-white/[0.06] text-white/90 hover:border-bento-volt/60 hover:text-bento-volt",
                        )}
                      >
                        {sector.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-white/60">
                  Tap any sector above to pre-select it directly in your free waitlist profile.
                </p>
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              2. MORE THAN $10,000 IN RESOURCE ACCESS.
             ========================================================= */}
          <RevealSection>
            <div className="space-y-7">
              <div className="max-w-3xl space-y-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="volt" />
                  <span>Tailored Builder Infrastructure</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  MORE THAN $10,000 IN RESOURCE ACCESS.
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Every selected builder will receive access to resources valued at more than
                  $10,000, tailored to the needs and development stage of their venture.
                </p>
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-foreground/80">
                  Resources may include:
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {RESOURCE_PILLARS.map((item, idx) => {
                  const Icon = item.icon;
                  const isDark = idx === 0 || idx === 4 || idx === 8;
                  return (
                    <div
                      key={item.title}
                      className={cn(
                        "flex items-start gap-4 rounded-[24px] p-5 transition-transform duration-300 hover:-translate-y-0.5",
                        isDark
                          ? "border border-white/10 bg-bento-dark text-bento-dark-fg shadow-[0_18px_40px_-24px_rgba(0,0,0,0.6)]"
                          : "dot-glass-panel text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-2xl",
                          isDark
                            ? "border border-white/15 bg-white/[0.06] text-bento-volt"
                            : "bg-bento-dark text-bento-volt",
                        )}
                      >
                        <Icon className="size-5" />
                      </span>
                      <div className="space-y-1">
                        <span
                          className={cn(
                            "font-mono text-[10px] font-bold",
                            isDark ? "text-bento-volt" : "text-primary",
                          )}
                        >
                          №0{idx + 1}
                        </span>
                        <p
                          className={cn(
                            "text-sm font-semibold leading-snug",
                            isDark ? "text-white" : "text-foreground",
                          )}
                        >
                          {item.title}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Transparent $10B Ecosystem Clarification Card */}
              <div className="rounded-[28px] border border-glass-border bg-card/85 p-6 backdrop-blur-xl sm:p-8">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-2">
                    <p className="font-display text-lg font-bold tracking-[-0.02em] text-foreground sm:text-xl">
                      The wider DOT ecosystem has an aggregate resource availability target of{" "}
                      <span className="text-primary">$10 billion</span>.
                    </p>
                    <p className="max-w-4xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      This represents the broader resource ecosystem and its ambition to connect
                      people and ventures to productive infrastructure, technology, education,
                      networks and opportunities. It is not $10 billion in cash funding or a
                      guarantee of equal allocations to participants.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              3 & 4. CAPITAL & EXTERNAL INVESTOR ACCESS
             ========================================================= */}
          <RevealSection>
            <div className="grid gap-6 lg:grid-cols-12">
              {/* DOT'S $1 MILLION DIRECT INVESTMENT */}
              <article className="flex flex-col justify-between rounded-[32px] border border-[#121A17]/20 bg-bento-volt p-7 text-bento-volt-fg shadow-[0_24px_48px_-24px_oklch(0.75_0.18_130/0.35)] sm:p-10 lg:col-span-6">
                <div className="space-y-4">
                  <span className="inline-flex items-center gap-2 rounded-full border border-bento-volt-fg/30 bg-bento-volt-fg/10 px-3.5 py-1 text-xs font-bold">
                    <LiveDotSign tone="ink" />
                    <span>Direct Venture Capital Pool</span>
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] sm:text-4xl">
                    DOT&apos;S $1 MILLION DIRECT INVESTMENT.
                  </h2>
                  <p className="text-sm font-medium leading-relaxed text-bento-volt-fg/88 sm:text-base">
                    We believe that promising ventures need more than advice. They need
                    opportunities to access capital.
                  </p>
                  <p className="text-sm font-semibold leading-relaxed text-bento-volt-fg sm:text-base">
                    Through DOT BUILD 2027, DOT will independently invest{" "}
                    <span className="underline decoration-bento-volt-fg/40 underline-offset-4">
                      $10,000 in each of 100 selected ventures
                    </span>
                    , representing a total direct investment pool of{" "}
                    <span className="font-extrabold">$1,000,000</span>.
                  </p>
                  <p className="text-sm leading-relaxed text-bento-volt-fg/85">
                    The investment recipients will be selected through the programme&apos;s
                    evaluation and final pitching process.
                  </p>
                </div>

                <div className="mt-8 rounded-2xl border border-[#121A17]/20 bg-[#111815] px-4 py-3.5 text-white">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-bento-volt">
                    Official Announcement
                  </p>
                  <p className="mt-1 text-xs font-medium text-white/90 sm:text-sm">
                    The 100 recipients will be announced on Day 3 of DOT DEMO 2027.
                  </p>
                </div>
              </article>

              {/* MEET THE INVESTORS. BUILD THE CONNECTIONS. */}
              <article className="flex flex-col justify-between rounded-[32px] border border-white/10 bg-bento-dark p-7 text-bento-dark-fg shadow-[0_24px_48px_-24px_rgba(0,0,0,0.65)] sm:p-10 lg:col-span-6">
                <div className="space-y-4">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold text-bento-volt">
                    <LiveDotSign tone="volt" pulse />
                    <span>External Capital &amp; Strategic Partners</span>
                  </span>
                  <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-4xl">
                    MEET THE INVESTORS. BUILD THE CONNECTIONS.
                  </h2>
                  <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                    DOT DEMO will also bring founders into contact with external investors,
                    businesses and strategic partners.
                  </p>
                  <p className="text-sm leading-relaxed text-white/85 sm:text-base">
                    Participating ventures may have opportunities to pitch for external investment
                    ranging from <strong className="text-bento-volt">$10,000 to $1 million or more</strong>,
                    depending on investor interest, due diligence and individually negotiated terms.
                  </p>
                </div>

                <div className="mt-8 rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-3.5">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-white/60">
                    Programme Disclosure
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-white/75 sm:text-sm">
                    External investment is independent of DOT&apos;s $1 million direct investment
                    pool and is not guaranteed.
                  </p>
                </div>
              </article>
            </div>
          </RevealSection>

          {/* =========================================================
              5. 90 DAYS TO BUILD.
             ========================================================= */}
          <RevealSection>
            <div className="space-y-7">
              <div className="max-w-2xl space-y-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="emerald" />
                  <span>Execution Roadmap</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  90 DAYS TO BUILD.
                </h2>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                {BUILD_SPRINTS.map((sprint, idx) => {
                  const isActive = idx === activeSprint;
                  return (
                    <button
                      key={sprint.window}
                      type="button"
                      onMouseEnter={() => setActiveSprint(idx)}
                      onFocus={() => setActiveSprint(idx)}
                      onClick={() => setActiveSprint(idx)}
                      className={cn(
                        "flex h-full w-full flex-col justify-between rounded-[28px] border p-6 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? "-translate-y-1 border-[#121A17]/20 bg-bento-volt text-bento-volt-fg shadow-[0_22px_44px_-24px_oklch(0.75_0.18_130/0.45)]"
                          : idx === 1
                            ? "border-white/10 bg-bento-dark text-bento-dark-fg shadow-[0_18px_40px_-24px_rgba(0,0,0,0.6)] hover:-translate-y-0.5"
                            : "dot-glass-panel text-foreground hover:-translate-y-0.5",
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-3 py-1 font-mono text-[11px] font-bold",
                              isActive
                                ? "border-bento-volt-fg/25 bg-bento-volt-fg/10 text-bento-volt-fg"
                                : idx === 1
                                  ? "border-white/15 bg-white/5 text-bento-volt"
                                  : "border-glass-border bg-glass-bg text-primary",
                            )}
                          >
                            {sprint.window}
                          </span>
                          <SparkHallmark
                            className={cn(
                              "size-4 transition-transform duration-300",
                              isActive
                                ? "rotate-45 text-bento-volt-fg"
                                : idx === 1
                                  ? "text-bento-volt/70"
                                  : "text-muted-foreground/60",
                            )}
                          />
                        </div>

                        <h3 className="mt-5 font-display text-2xl font-bold tracking-[-0.025em]">
                          {sprint.title}
                        </h3>
                        <p
                          className={cn(
                            "mt-2.5 text-sm leading-relaxed",
                            isActive
                              ? "text-bento-volt-fg/86"
                              : idx === 1
                                ? "text-white/75"
                                : "text-muted-foreground",
                          )}
                        >
                          {sprint.desc}
                        </p>
                      </div>

                      <p
                        className={cn(
                          "mt-6 border-t pt-3 font-mono text-[11px] font-semibold",
                          isActive
                            ? "border-bento-volt-fg/20 text-bento-volt-fg"
                            : idx === 1
                              ? "border-white/10 text-white/60"
                              : "border-glass-border text-muted-foreground",
                        )}
                      >
                        Sprint №{sprint.num}
                      </p>
                    </button>
                  );
                })}
              </div>

              <p className="text-center text-sm font-medium text-muted-foreground">
                Every venture will work toward milestones appropriate to its starting point and
                development stage.
              </p>
            </div>
          </RevealSection>

          {/* =========================================================
              6. DOT DEMO 2027
             ========================================================= */}
          <RevealSection>
            <div className="rounded-[34px] border border-white/10 bg-bento-dark p-7 text-bento-dark-fg shadow-[0_26px_56px_-26px_rgba(0,0,0,0.7)] sm:p-10 lg:p-12">
              <div className="max-w-3xl space-y-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold text-bento-volt">
                  <LiveDotSign tone="volt" pulse />
                  <span>Three-Day Ecosystem Culmination</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-4xl">
                  DOT DEMO 2027
                </h2>
                <p className="text-sm leading-relaxed text-white/75 sm:text-base">
                  The culmination of DOT BUILD will be a three-day event bringing together builders,
                  investors, businesses, institutions, media and the wider innovation ecosystem.
                </p>
              </div>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {DEMO_DAYS.map((d) => (
                  <div
                    key={d.day}
                    className={cn(
                      "flex flex-col justify-between rounded-[24px] p-6",
                      d.tone === "volt"
                        ? "border border-[#121A17]/20 bg-bento-volt text-bento-volt-fg"
                        : d.tone === "obsidian"
                          ? "border border-white/15 bg-white/[0.06] text-white"
                          : "border border-white/12 bg-white/[0.03] text-white",
                    )}
                  >
                    <div>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-3 py-1 font-mono text-[11px] font-bold",
                          d.tone === "volt"
                            ? "bg-[#111815] text-bento-volt"
                            : "border border-white/15 bg-white/5 text-bento-volt",
                        )}
                      >
                        {d.day}
                      </span>
                      <h3 className="mt-4 font-display text-xl font-bold tracking-[-0.02em]">
                        {d.title}
                      </h3>
                      <p
                        className={cn(
                          "mt-2 text-sm leading-relaxed",
                          d.tone === "volt" ? "text-bento-volt-fg/85" : "text-white/75",
                        )}
                      >
                        {d.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-8 border-t border-white/10 pt-6 text-center font-display text-lg font-bold tracking-[-0.015em] text-bento-volt sm:text-xl">
                DOT DEMO is where the work of the programme meets the world.
              </p>
            </div>
          </RevealSection>

          {/* =========================================================
              7. FROM POTENTIAL TO PRODUCTIVITY. FROM PRODUCTIVITY TO OWNERSHIP.
             ========================================================= */}
          <RevealSection>
            <div className="space-y-8">
              <div className="max-w-3xl space-y-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
                  <LiveDotSign tone="emerald" />
                  <span>DOT Venture Progression Ecosystem</span>
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-4xl">
                  FROM POTENTIAL TO PRODUCTIVITY. FROM PRODUCTIVITY TO OWNERSHIP.
                </h2>
                <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                  DOT connects people to knowledge, resources, opportunities, markets and
                  infrastructure to create economic value.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  We believe talent should not be limited by access to capital, education,
                  technology or productive resources.
                </p>
                <p className="pt-1 font-mono text-xs font-bold uppercase tracking-wider text-foreground/80">
                  Through the DOT Venture Progression Ecosystem, people can:
                </p>
              </div>

              <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {PROGRESSION_PILLARS.map((step, idx) => {
                  const isVolt = idx === 5;
                  const isDark = idx === 0 || idx === 2 || idx === 4;
                  return (
                    <li
                      key={step.num}
                      className={cn(
                        "flex flex-col justify-between rounded-[26px] p-6 transition-transform duration-300 hover:-translate-y-0.5",
                        isVolt
                          ? "border border-[#121A17]/20 bg-bento-volt text-bento-volt-fg shadow-[0_18px_40px_-24px_oklch(0.75_0.18_130/0.35)]"
                          : isDark
                            ? "border border-white/10 bg-bento-dark text-bento-dark-fg shadow-[0_18px_40px_-24px_rgba(0,0,0,0.6)]"
                            : "dot-glass-panel text-foreground",
                      )}
                    >
                      <div>
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-3 py-1 font-mono text-[11px] font-bold",
                            isVolt
                              ? "border-bento-volt-fg/25 bg-bento-volt-fg/10 text-bento-volt-fg"
                              : isDark
                                ? "border-white/15 bg-white/5 text-bento-volt"
                                : "border-glass-border bg-glass-bg text-primary",
                          )}
                        >
                          {step.num}
                        </span>
                        <h3 className="mt-4 font-display text-xl font-bold tracking-[-0.02em]">
                          {step.title}
                        </h3>
                        <p
                          className={cn(
                            "mt-2 text-sm leading-relaxed",
                            isVolt
                              ? "text-bento-volt-fg/85"
                              : isDark
                                ? "text-white/75"
                                : "text-muted-foreground",
                          )}
                        >
                          {step.desc}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {/* Economic Progression Flywheel Banner */}
              <div className="dot-glass-panel rounded-[30px] p-6 text-center sm:p-9">
                <p className="mx-auto max-w-4xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Knowledge creates capability. Capability enables execution. Execution creates
                  value. Value creates purchasing power. Purchasing power unlocks productive
                  resources. Productive resources enable greater creation, participation and
                  ownership.
                </p>
                <p className="mt-3 text-sm font-medium text-muted-foreground">
                  And the cycle continues.
                </p>
                <p className="mt-4 font-display text-xl font-extrabold tracking-[-0.025em] text-foreground sm:text-2xl">
                  You don&apos;t just join DOT. You progress through it.
                </p>
              </div>
            </div>
          </RevealSection>

          {/* =========================================================
              8. YOUR FIRST STEP IS FREE — PROGRESSIVE WAITLIST
             ========================================================= */}
          <section
            id="waitlist"
            ref={waitlistSectionRef}
            className="scroll-mt-24 space-y-8"
          >
            <RevealSection>
              <div className="dot-glass-panel rounded-[36px] px-5 py-10 sm:px-10 sm:py-14">
                <div className="mx-auto max-w-3xl space-y-4 text-center">
                  <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3.5 py-1.5 text-xs font-semibold text-foreground backdrop-blur-xl">
                    <LiveDotSign tone="volt" pulse />
                    <span>Free Waitlist · Initial Evaluation</span>
                  </span>

                  <h2 className="font-display text-3xl font-extrabold leading-[1.04] tracking-[-0.03em] text-foreground sm:text-5xl">
                    YOUR FIRST STEP IS FREE.
                  </h2>

                  <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                    Join the DOT BUILD 2027 waitlist to express your interest, share preliminary
                    information about your venture and participate in the initial evaluation
                    process.
                  </p>

                  <p className="font-display text-base font-bold text-primary sm:text-lg">
                    The waitlist is completely free.
                  </p>

                  <div className="mx-auto max-w-2xl rounded-2xl border border-border/80 bg-card/75 px-4 py-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    <p>
                      Candidates invited to the official application stage will be required to
                      complete the formal venture application and make the{" "}
                      <strong className="text-foreground">
                        $200 application commitment per venture
                      </strong>
                      .
                    </p>
                    <p className="mt-1.5">
                      Joining the waitlist does not guarantee an invitation or admission into the
                      programme.
                    </p>
                  </div>
                </div>

                <div className="mt-10">
                  <DotBuildWaitlistFlow selectedIndustry={selectedIndustry} />
                </div>

                <div className="mt-10 flex flex-col items-center justify-center gap-3 border-t border-glass-border pt-7 text-center">
                  <p className="font-mono text-xs font-extrabold tracking-[0.18em] text-foreground sm:text-sm">
                    DREAM → BUILD → ARISE → BECOME.
                  </p>
                  <div className="flex items-center gap-2">
                    <DotCapsuleButton to="/platform" variant="glass" size="sm" showArrow>
                      Explore the DOT Platform
                    </DotCapsuleButton>
                  </div>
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
