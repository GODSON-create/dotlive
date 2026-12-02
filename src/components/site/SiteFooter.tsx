import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { KineticArrow, LiveDotSign } from "@/components/dot/DotSymbols";

const columns = [
  {
    title: "Platform",
    links: [
      { label: "Venture Workspace", to: "/platform" },
      { label: "Business Intelligence", to: "/platform" },
      { label: "FINDR Discovery", to: "/investors" },
      { label: "Foundries & Cohorts", to: "/platform" },
    ],
  },
  {
    title: "Who It's For",
    links: [
      { label: "Founders & Builders", to: "/journey" },
      { label: "Communities & Leaders", to: "/communities" },
      { label: "Investors", to: "/investors" },
      { label: "Institutions & Partners", to: "/investors" },
    ],
  },
  {
    title: "Get Started",
    links: [
      { label: "Founder Scholarship", to: "/scholarship" },
      { label: "Start on DOT", to: "/start" },
      { label: "Sign in", to: "/auth" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative z-10 px-3 pb-8 pt-6 sm:px-6">
      <div className="dot-glass-panel mx-auto max-w-6xl rounded-[32px] px-6 py-12 sm:px-10">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div className="max-w-xs space-y-4">
            <Logo />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Build better. Build faster. Venture development, business intelligence, discovery, collaboration, and capital access in one integrated platform.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-medium text-muted-foreground">
              <LiveDotSign tone="emerald" />
              <span>Venture Building &amp; Capital Platform</span>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="font-display text-xs font-bold uppercase tracking-[0.12em] text-foreground/80">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="group/btn inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span>{link.label}</span>
                      <KineticArrow
                        diagonal
                        className="size-3 opacity-0 transition-opacity group-hover/btn:opacity-100"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-glass-border pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} DOT. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            Built for founders, investors, builders, institutions, and community leaders.
          </p>
        </div>
      </div>
    </footer>
  );
}
