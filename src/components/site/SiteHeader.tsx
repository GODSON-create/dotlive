import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { EcosystemSwitcher } from "./EcosystemSwitcher";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { DotCapsuleButton } from "@/components/dot/DotButtons";
import { SignMenuLines } from "@/components/dot/DotSymbols";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Explore BUILD", to: "/platform" },
  { label: "Progression", to: "/journey" },
  { label: "Communities", to: "/communities" },
  { label: "Investors", to: "/investors" },
  { label: "DOT BUILD 2027", to: "/scholarship" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-50 w-full px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        className={cn(
          "dot-glass mx-auto flex max-w-6xl items-center justify-between rounded-full px-3.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-4",
          scrolled
            ? "h-14 border-border bg-background/95 shadow-[0_18px_44px_-16px_rgba(0,0,0,0.45)] backdrop-blur-xl"
            : "h-[60px] bg-background/85 backdrop-blur-xl",
        )}
      >
        <div className="flex items-center gap-2.5">
          <Logo className="pl-0.5" />
          <div className="hidden lg:block">
            <EcosystemSwitcher compact />
          </div>
        </div>

        {/* Minimalist glass pill link rail */}
        <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-all duration-200 hover:bg-foreground/[0.06] hover:text-foreground"
              activeProps={{
                className:
                  "bg-foreground/[0.09] text-foreground shadow-[inset_0_1px_0_var(--glass-highlight)]",
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right actions: Theme switch + primary BUILD CTAs */}
        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          <DotCapsuleButton to="/auth" variant="glass" size="sm">
            Sign In
          </DotCapsuleButton>
          <DotCapsuleButton to="/start" variant="obsidian" size="sm" pulseDot>
            Get BUILD
          </DotCapsuleButton>
        </div>

        {/* Mobile triggers */}
        <div className="flex items-center gap-1.5 md:hidden">
          <EcosystemSwitcher compact />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="inline-flex size-9 items-center justify-center rounded-full border border-glass-border bg-glass-bg text-foreground backdrop-blur-xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SignMenuLines open={open} />
          </button>
        </div>
      </div>

      {/* Floating frosted glass mobile menu sheet */}
      <div
        aria-hidden={!open}
        className={cn(
          "mx-auto max-w-6xl overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden",
          open
            ? "visible mt-2 max-h-[460px] opacity-100"
            : "invisible max-h-0 opacity-0 pointer-events-none",
        )}
      >
        <nav
          aria-label="Mobile"
          className="dot-glass flex flex-col gap-1 rounded-[24px] p-3"
        >
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className="flex h-11 items-center justify-between rounded-2xl px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
              activeProps={{ className: "bg-foreground/[0.08] text-foreground" }}
            >
              <span>{item.label}</span>
              <span className="size-1.5 rounded-full bg-bento-volt/70" aria-hidden="true" />
            </Link>
          ))}
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-glass-border pt-3">
            <DotCapsuleButton
              to="/auth"
              variant="glass"
              size="md"
              onClick={() => setOpen(false)}
              className="w-full"
            >
              Sign In
            </DotCapsuleButton>
            <DotCapsuleButton
              to="/start"
              variant="obsidian"
              size="md"
              pulseDot
              onClick={() => setOpen(false)}
              className="w-full"
            >
              Get BUILD
            </DotCapsuleButton>
          </div>
        </nav>
      </div>
    </header>
  );
}
