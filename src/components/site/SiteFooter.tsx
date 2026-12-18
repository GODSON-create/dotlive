import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { EcosystemSwitcher } from "./EcosystemSwitcher";
import { KineticArrow, LiveDotSign } from "@/components/dot/DotSymbols";
import { BRAND } from "@/lib/brand";

const columns = [
  {
    title: "BUILD Application",
    links: [
      { label: "Explore BUILD", to: "/platform" },
      { label: "Venture Progression", to: "/journey" },
      { label: "FINDR & Investors", to: "/investors" },
      { label: "Communities & Hubs", to: "/communities" },
    ],
  },
  {
    title: "Access & Programmes",
    links: [
      { label: "Get BUILD / Download", to: "/start" },
      { label: "Sign In", to: "/auth" },
      { label: "Create Free Account", to: "/auth", search: { mode: "signup" } },
      { label: "DOT BUILD 2027 Cohort", to: "/scholarship" },
    ],
  },
  {
    title: "Ecosystem & Legal",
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
              <strong>{BRAND.appFullName}</strong> is the venture-building and execution
              application within the <strong>{BRAND.ecosystemName}</strong> ecosystem — uniting
              venture workspaces, GRIOT AI intelligence, FINDR discovery, PING by DOT connectivity,
              and AURION financial infrastructure.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-medium text-muted-foreground">
                <LiveDotSign tone="emerald" />
                <span>{BRAND.appFullName}</span>
              </div>
              <EcosystemSwitcher compact />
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
            © {new Date().getFullYear()} {BRAND.appFullName} · {BRAND.ecosystemName} Ecosystem ·{" "}
            {BRAND.parentName}. All rights reserved.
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
