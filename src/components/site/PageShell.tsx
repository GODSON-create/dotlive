import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { LiveDotSign, SparkHallmark } from "@/components/dot/DotSymbols";
import { RevealSection } from "@/components/dot/DotButtons";

export function PageShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />
      <SiteHeader />

      <main className="relative z-10 flex-1">
        <section className="px-4 pb-10 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3.5 py-1.5 text-xs font-semibold tracking-tight text-foreground backdrop-blur-xl">
              <LiveDotSign tone="volt" />
              <span>{eyebrow}</span>
              <SparkHallmark className="size-3 text-primary" />
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.03] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[3.5rem]">
              {title}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {intro}
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6 lg:px-8">{children}</div>
      </main>

      <SiteFooter />
    </div>
  );
}

export function FeatureGrid({
  items,
}: {
  items: { title: string; desc: string; tag?: string }[];
}) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item, idx) => {
        const isObsidian = idx % 3 === 0;
        const isVolt = idx % 3 === 2;
        return (
          <RevealSection key={item.title} delayMs={idx * 55}>
            <article
              className={
                isObsidian
                  ? "group relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_18px_40px_-24px_rgba(0,0,0,0.6)] transition-all duration-300 hover:-translate-y-1"
                  : isVolt
                    ? "group relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] border border-[#121A17]/15 bg-bento-volt p-6 text-bento-volt-fg shadow-[0_18px_40px_-24px_rgba(0,0,0,0.35)] transition-all duration-300 hover:-translate-y-1"
                    : "dot-glass-panel group relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] p-6 text-foreground transition-all duration-300 hover:-translate-y-1"
              }
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={
                      isObsidian
                        ? "inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] font-medium text-bento-volt"
                        : isVolt
                          ? "inline-flex items-center rounded-full border border-bento-volt-fg/25 bg-bento-volt-fg/10 px-3 py-1 font-mono text-[11px] font-semibold text-bento-volt-fg"
                          : "inline-flex items-center rounded-full border border-glass-border bg-glass-bg px-3 py-1 font-mono text-[11px] font-medium text-primary"
                    }
                  >
                    №0{idx + 1}
                  </span>
                  {item.tag && (
                    <span
                      className={
                        isObsidian
                          ? "text-[11px] font-medium text-white/60"
                          : isVolt
                            ? "text-[11px] font-semibold text-bento-volt-fg/75"
                            : "text-[11px] font-medium text-muted-foreground"
                      }
                    >
                      {item.tag}
                    </span>
                  )}
                </div>

                <h3 className="mt-5 font-display text-xl font-bold tracking-[-0.02em]">
                  {item.title}
                </h3>
                <p
                  className={
                    isObsidian
                      ? "mt-2.5 text-sm leading-relaxed text-white/72"
                      : isVolt
                        ? "mt-2.5 text-sm leading-relaxed text-bento-volt-fg/82"
                        : "mt-2.5 text-sm leading-relaxed text-muted-foreground"
                  }
                >
                  {item.desc}
                </p>
              </div>
            </article>
          </RevealSection>
        );
      })}
    </div>
  );
}
