import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/site/Logo";
import { SiteFooter } from "@/components/site/SiteFooter";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import {
  DotCapsuleButton,
  RevealSection,
  TactileHeroButton,
} from "@/components/dot/DotButtons";
import {
  LiveDotSign,
  SignFindr,
  SignFoundry,
  SignRegistry,
  SparkHallmark,
} from "@/components/dot/DotSymbols";

export const Route = createFileRoute("/start")({
  head: () => ({
    meta: [
      { title: "Start on DOT — Build Better. Build Faster." },
      {
        name: "description",
        content:
          "Create one free DOT account to build stronger ventures, track business intelligence, collaborate with peers, and prepare for investor discovery on FINDR.",
      },
      { property: "og:title", content: "Start on DOT — Venture Building & Capital Platform" },
      {
        property: "og:description",
        content:
          "Build better. Build faster. Create your free DOT account to structure your venture and connect with investors and communities.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StartPage,
});

const STEPS = [
  {
    num: "№01",
    icon: SignFoundry,
    title: "Create your free DOT account",
    body: "Access venture tools, Foundries, communities, and investor discovery from one integrated workspace.",
    style: "dark" as const,
  },
  {
    num: "№02",
    icon: SignRegistry,
    title: "Structure your venture workspace",
    body: "Bring co-founders and builders together to organise your profile, traction evidence, and pitch documents.",
    style: "glass" as const,
  },
  {
    num: "№03",
    icon: SignFindr,
    title: "Sharpen readiness & unlock FINDR",
    body: "Use business intelligence to strengthen execution and submit your venture for discovery on FINDR when ready.",
    style: "volt" as const,
  },
];

function StartPage() {
  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />

      {/* Minimalist floating glass header */}
      <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="dot-glass mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full px-4">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <DotCapsuleButton to="/auth" variant="glass" size="sm">
              Sign in
            </DotCapsuleButton>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <div className="dot-glass-panel rounded-[36px] px-5 py-10 sm:px-10 sm:py-14">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3.5 py-1.5 text-xs font-semibold text-foreground backdrop-blur-xl">
              <LiveDotSign tone="volt" pulse />
              <span>Free to join · No payment required</span>
              <SparkHallmark className="size-3 text-primary" />
            </span>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[3.6rem]">
              Build better. Build faster. All in one place.
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Create your DOT account to structure your venture, sharpen execution with business intelligence, collaborate with your team, and prepare for investor discovery on FINDR.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <TactileHeroButton to="/auth" search={{ mode: "signup" }} showCompanion={false}>
                Create free account
              </TactileHeroButton>
              <DotCapsuleButton to="/auth" variant="glass" size="lg" showArrow diagonal>
                Sign in
              </DotCapsuleButton>
            </div>
          </div>

          {/* 3-Card Contrasting Onboarding Triad */}
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, idx) => {
              const Icon = s.icon;
              return (
                <RevealSection key={s.title} delayMs={idx * 70}>
                  <li
                    className={
                      s.style === "dark"
                        ? "flex h-full flex-col justify-between rounded-[26px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_18px_40px_-24px_rgba(0,0,0,0.6)]"
                        : s.style === "volt"
                          ? "flex h-full flex-col justify-between rounded-[26px] border border-[#121A17]/20 bg-bento-volt p-6 text-bento-volt-fg shadow-[0_18px_40px_-24px_oklch(0.75_0.18_130/0.35)]"
                          : "dot-glass flex h-full flex-col justify-between rounded-[26px] p-6 text-foreground"
                    }
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className={
                            s.style === "dark"
                              ? "flex size-10 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-bento-volt"
                              : s.style === "volt"
                                ? "flex size-10 items-center justify-center rounded-2xl bg-[#111815] text-bento-volt"
                                : "flex size-10 items-center justify-center rounded-2xl bg-bento-dark text-bento-volt"
                          }
                        >
                          <Icon className="size-5" aria-hidden="true" />
                        </span>
                        <span
                          className={
                            s.style === "dark"
                              ? "font-mono text-xs font-bold text-bento-volt"
                              : s.style === "volt"
                                ? "font-mono text-xs font-bold text-bento-volt-fg"
                                : "font-mono text-xs font-bold text-primary"
                          }
                        >
                          {s.num}
                        </span>
                      </div>

                      <h2 className="mt-5 font-display text-lg font-bold tracking-[-0.02em]">
                        {s.title}
                      </h2>
                      <p
                        className={
                          s.style === "dark"
                            ? "mt-2 text-sm leading-relaxed text-white/72"
                            : s.style === "volt"
                              ? "mt-2 text-sm leading-relaxed text-bento-volt-fg/82"
                              : "mt-2 text-sm leading-relaxed text-muted-foreground"
                        }
                      >
                        {s.body}
                      </p>
                    </div>
                  </li>
                </RevealSection>
              );
            })}
          </ol>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
