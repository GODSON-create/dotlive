import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  Coins,
  LayoutGrid,
  ShieldCheck,
  Vault,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type WalletDestination = "overview" | "assets" | "transact" | "vault" | "activity";

const WALLET_NAV: {
  id: WalletDestination;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "assets", label: "Assets", icon: Coins },
  { id: "transact", label: "Transact", icon: ArrowLeftRight },
  { id: "vault", label: "Vault", icon: Vault },
  { id: "activity", label: "Activity", icon: Activity },
];

/**
 * Dedicated DOT Wallet Workspace Shell (Part E).
 * Replaces the main DOT navigation while the user is inside the Wallet with the
 * locked 5-destination Wallet navigation: Overview · Assets · Transact · Vault · Activity.
 * (No Listings tab — Venture listings remain inside Build / FINDR.)
 */
export function WalletShell({
  active,
  onSelect,
  dotId,
  pendingCount = 0,
  children,
}: {
  active: WalletDestination;
  onSelect: (dest: WalletDestination) => void;
  dotId?: string | null;
  pendingCount?: number;
  children: ReactNode;
}) {
  return (
    <div className="dot-wallet-workspace min-h-dvh bg-canvas text-foreground">
      {/* Dedicated Wallet Header with explicit exit back to DOT */}
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-full px-3 text-xs font-medium"
              asChild
            >
              <Link to="/dashboard">
                <ArrowLeft className="size-3.5" strokeWidth={2} />
                <span>DOT</span>
              </Link>
            </Button>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold tracking-tight text-foreground sm:text-base">
                DOT Wallet
              </p>
              <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                AURION Financial Infrastructure · Non-Cash DOT Credits
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {dotId && (
              <span className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 font-mono text-xs text-muted-foreground sm:inline-flex">
                <ShieldCheck className="size-3.5 text-primary" />
                {dotId}
              </span>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl items-start gap-6 px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
        {/* Desktop Dedicated 5-Destination Wallet Rail */}
        <aside
          aria-label="Wallet navigation"
          className="sticky top-22 hidden w-56 shrink-0 flex-col gap-2 rounded-[24px] border border-border bg-card p-3 lg:flex"
        >
          <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Wallet Workspace
          </p>
          {WALLET_NAV.map((item) => {
            const isSelected = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isSelected ? "page" : undefined}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "flex h-11 w-full items-center justify-between gap-2.5 rounded-xl px-3 text-sm font-medium transition-all",
                  isSelected
                    ? "bg-hero-ink text-hero-ink-foreground shadow-xs dark:bg-primary dark:text-primary-foreground font-semibold"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="size-4 shrink-0" strokeWidth={1.85} />
                  <span>{item.label}</span>
                </span>
                {item.id === "activity" && pendingCount > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                      isSelected ? "bg-white/20 text-current dark:bg-black/20" : "bg-gold/18 text-gold",
                    )}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}

          <div className="mt-2 border-t border-border pt-3">
            <Link
              to="/findr"
              className="flex h-10 items-center justify-between rounded-xl px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <span>Listings live in FINDR</span>
              <span>↗</span>
            </Link>
          </div>
        </aside>

        {/* Main Wallet Destination Surface */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Mobile Floating Kinetic-Glass 5-Destination Wallet Dock (Replaces main DOT nav!) */}
      <nav
        aria-label="Wallet mobile navigation"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-full border border-glass-border bg-glass-panel p-1.5 shadow-lg backdrop-blur-xl">
          {WALLET_NAV.map((item) => {
            const isSelected = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isSelected ? "page" : undefined}
                aria-label={item.label}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "relative flex h-11 items-center justify-center gap-1.5 rounded-full transition-all duration-200",
                  isSelected
                    ? "bg-hero-ink px-3.5 text-hero-ink-foreground shadow-sm dark:bg-primary dark:text-primary-foreground font-semibold"
                    : "w-11 text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                )}
              >
                <item.icon className="size-[18px] shrink-0" strokeWidth={1.85} />
                {isSelected && <span className="text-[11px] font-semibold">{item.label}</span>}
                {item.id === "activity" && pendingCount > 0 && !isSelected && (
                  <span className="absolute right-2 top-2 size-2 rounded-full bg-gold" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
