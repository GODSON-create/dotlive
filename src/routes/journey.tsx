import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { RevealSection, TactileHeroButton } from "@/components/dot/DotButtons";
import { SparkHallmark } from "@/components/dot/DotSymbols";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/journey")({
  head: () => ({
    meta: [
      { title: "Founder Progression — DOT" },
      {
        name: "description",
        content:
          "Assess, Build, Validate, Pitch, Fund, and Scale — the six measurable progression stages on DOT.",
      },
      { property: "og:title", content: "DOT Founder Progression" },
      {
        property: "og:description",
        content: "Six measurable stages of venture progression on DOT.",
      },
    ],
  }),
  component: JourneyPage,
});

const stages = [
  {
    n: "01",
    label: "Assess",
    tag: "AVA Benchmark",
    desc: "Complete AVA to benchmark operational readiness across problem clarity, market, product, and team execution.",
  },
  {
    n: "02",
    label: "Build",
    tag: "Venture Registry",
    desc: "Manage your structured venture record, co-founder roles, and Builders Challenge execution milestones. Educational media lives on Ping.",
  },
  {
    n: "03",
    label: "Validate",
    tag: "Tiered Evidence",
    desc: "Record customers, revenue, and operating metrics backed by verifiable evidence and tiered visibility controls.",
  },
  {
    n: "04",
    label: "Pitch",
    tag: "FINDR Review",
    desc: "Enter Pitchathons, publish approved venture profiles to FINDR, and present structured progress to reviewers.",
  },
  {
    n: "05",
    label: "Fund",
    tag: "AURION Capital",
    desc: "Connect with verified investors and Capital Partners through FINDR and AURION-backed investment infrastructure.",
  },
  {
    n: "06",
    label: "Scale",
    tag: "Foundries & Growth",
    desc: "Expand through founder communities, Foundries like ARISE, and continuous AVA reassessment.",
  },
];

function JourneyPage() {
  const [activeStage, setActiveStage] = useState(0);

  return (
    <PageShell
      eyebrow="Founder Progression"
      title="Six measurable stages of venture building"
      intro="Every founder progresses through verifiable milestones — without unsubstantiated valuation promises."
    >
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {stages.map((s, idx) => {
          const isActive = idx === activeStage;
          return (
            <RevealSection key={s.n} delayMs={idx * 50}>
              <button
                type="button"
                onMouseEnter={() => setActiveStage(idx)}
                onFocus={() => setActiveStage(idx)}
                onClick={() => setActiveStage(idx)}
                className={cn(
                  "flex h-full w-full flex-col justify-between rounded-[28px] border p-6 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "-translate-y-1 border-[#121A17]/20 bg-bento-volt text-bento-volt-fg shadow-[0_22px_44px_-24px_oklch(0.75_0.18_130/0.45)]"
                    : idx % 2 === 0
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
                          : idx % 2 === 0
                            ? "border-white/15 bg-white/5 text-bento-volt"
                            : "border-glass-border bg-glass-bg text-primary",
                      )}
                    >
                      №{s.n}
                    </span>
                    <SparkHallmark
                      className={cn(
                        "size-4 transition-transform duration-300",
                        isActive
                          ? "rotate-45 text-bento-volt-fg"
                          : idx % 2 === 0
                            ? "text-bento-volt/60"
                            : "text-muted-foreground/50",
                      )}
                    />
                  </div>
                  <h2 className="mt-5 font-display text-2xl font-bold tracking-[-0.025em]">
                    {s.label}
                  </h2>
                  <p
                    className={cn(
                      "mt-2.5 text-sm leading-relaxed",
                      isActive
                        ? "text-bento-volt-fg/85"
                        : idx % 2 === 0
                          ? "text-white/72"
                          : "text-muted-foreground",
                    )}
                  >
                    {s.desc}
                  </p>
                </div>

                <p
                  className={cn(
                    "mt-6 border-t pt-3 font-mono text-[11px] font-semibold",
                    isActive
                      ? "border-bento-volt-fg/20 text-bento-volt-fg"
                      : idx % 2 === 0
                        ? "border-white/10 text-white/60"
                        : "border-glass-border text-muted-foreground",
                  )}
                >
                  {s.tag}
                </p>
              </button>
            </RevealSection>
          );
        })}
      </div>

      <div className="mt-12 flex justify-center">
        <TactileHeroButton to="/start" showCompanion={false}>
          Begin stage №01
        </TactileHeroButton>
      </div>
    </PageShell>
  );
}
