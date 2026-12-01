import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { RevealSection, TactileHeroButton } from "@/components/dot/DotButtons";
import {
  LiveDotSign,
  SignAurion,
  SignFindr,
  SignFoundry,
  SignPing,
  SignRegistry,
  SignVerifySeal,
  SparkHallmark,
} from "@/components/dot/DotSymbols";

export const Route = createFileRoute("/scholarship")({
  head: () => ({
    meta: [
      { title: "Founder Scholarship Program — DOT" },
      {
        name: "description",
        content:
          "Secure institutional subsidies, AVA venture assessments, and structured readiness reports to progress your startup.",
      },
    ],
  }),
  component: ScholarshipPage,
});

const benefits = [
  {
    title: "AVA Venture Assessment",
    desc: "Rigorous assessment covering strategy, market, product, and team execution metrics.",
    icon: SignVerifySeal,
  },
  {
    title: "Vantage Diagnostic Report",
    desc: "Structured diagnostic feedback highlighting strengths and measurable operational gaps.",
    icon: SignRegistry,
  },
  {
    title: "FINDR Discovery Readiness",
    desc: "Structured preparation and review workflow for publishing approved venture profiles.",
    icon: SignFindr,
  },
  {
    title: "Founder Spotlight Access",
    desc: "Eligible ventures can apply for curated spotlight placement inside DOT.",
    icon: SparkHallmark,
  },
  {
    title: "Verified Founder Identity",
    desc: "One DOT identity across ventures, co-founder roles, Foundries, and communities.",
    icon: SignFoundry,
  },
  {
    title: "Founder Sessions & Pitchathons",
    desc: "Access live workshops, Ping community sessions, and competitive ecosystem pitchathons.",
    icon: SignPing,
  },
  {
    title: "AURION Investor Readiness",
    desc: "Prepare clean structured records compatible with AURION capital partner infrastructure.",
    icon: SignAurion,
  },
];

function ScholarshipPage() {
  return (
    <PageShell
      eyebrow="Founder Scholarship"
      title="Africa's Venture Progression Subsidies"
      intro="Subsidized founder access to DOT's diagnostic suite, structured readiness reports, and curated community progression."
    >
      <div className="space-y-14">
        {/* Contrasting Obsidian + Volt Subsidy Stage */}
        <RevealSection>
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-[32px] border border-white/10 bg-bento-dark p-7 text-bento-dark-fg shadow-[0_24px_48px_-24px_rgba(0,0,0,0.65)] sm:p-10 lg:col-span-7">
              <div className="space-y-5">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold text-bento-volt">
                  <LiveDotSign tone="volt" pulse />
                  Institutional Support Program
                </span>
                <h2 className="font-display text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-4xl">
                  Apply for the ₦30,000 Subsidized Access
                </h2>
                <p className="text-sm leading-relaxed text-white/72 sm:text-base">
                  Venture building should be backed by clean, verifiable milestones. DOT offers qualified founders subsidized access to our diagnostic suite, review tools, and ecosystem sessions.
                </p>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {[
                  "Structured AVA readiness report",
                  "Digital milestone verification",
                  "Community & Foundry access",
                  "Non-cash DOT credit allocation",
                ].map((point) => (
                  <div
                    key={point}
                    className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white/90"
                  >
                    <SparkHallmark className="size-3.5 text-bento-volt" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-[32px] border border-[#121A17]/20 bg-bento-volt p-7 text-bento-volt-fg shadow-[0_24px_48px_-24px_oklch(0.75_0.18_130/0.35)] sm:p-10 lg:col-span-5">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-bento-volt-fg/70">
                  Program Value
                </p>
                <p className="mt-1 font-display text-2xl font-bold line-through opacity-55 tabular-nums">
                  ₦300,000+
                </p>
                <p className="mt-6 font-mono text-[11px] font-bold uppercase tracking-wider text-bento-volt-fg/80">
                  Founder Contribution
                </p>
                <p className="mt-1 font-display text-5xl font-extrabold tracking-[-0.04em] tabular-nums">
                  ₦30,000
                </p>
                <p className="mt-3 text-xs font-medium leading-relaxed text-bento-volt-fg/80">
                  Allocates 2,000 non-cash DOT platform credits for assessment &amp; spotlight tools. Paid in local currency via Paystack.
                </p>
              </div>

              <div className="mt-8">
                <TactileHeroButton to="/auth" showCompanion={false} className="w-full justify-center">
                  Claim scholarship
                </TactileHeroButton>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* Core Benefits Glass Grid */}
        <div className="space-y-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] sm:text-3xl">
              What&apos;s Included in Subsidized Access
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {benefits.map((b, idx) => {
              const Icon = b.icon;
              return (
                <RevealSection key={b.title} delayMs={idx * 45}>
                  <div className="dot-glass-panel flex h-full gap-4 rounded-[24px] p-5 transition-transform duration-300 hover:-translate-y-0.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-bento-dark text-bento-volt">
                      <Icon className="size-5" />
                    </span>
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold tracking-[-0.015em]">
                        {b.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">{b.desc}</p>
                    </div>
                  </div>
                </RevealSection>
              );
            })}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
