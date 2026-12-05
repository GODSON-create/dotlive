import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { KineticArrow, LiveDotSign } from "@/components/dot/DotSymbols";

const columns = [
  {
    title: "Platform",
    links: [
      { label: "Platform Overview", to: "/platform" },
      { label: "Venture Progression", to: "/journey" },
      { label: "FINDR & Investors", to: "/investors" },
      { label: "Communities & Hubs", to: "/communities" },
    ],
  },
  {
    title: "Programmes",
    links: [
      { label: "DOT BUILD 2027", to: "/scholarship" },
      { label: "Start on DOT", to: "/start" },
      { label: "Create Free Account", to: "/auth", search: { mode: "signup" } },
      { label: "Sign In", to: "/auth" },
    ],
  },
  {
    title: "Governance",
    links: [
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms of Service", to: "/terms" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="relative z-10 px-3 pb-8 pt-6 sm:px-6">
      <div className="dot-glass-panel mx-auto max-w-6xl rounded-[32px] px-6 py-12 sm:px-10">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div className="max-w-xs space-y-4">
            <Logo />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Build better. Build faster. Venture development, GRIOT AI intelligence, FINDR
              discovery, Ping distribution, and AURION capital infrastructure in one unified
              platform.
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
                      search={"search" in link ? link.search : undefined}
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
            © {new Date().getFullYear()} DOT · Avantage Group. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <Link to="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
