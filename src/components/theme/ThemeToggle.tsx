import { useEffect, useState } from "react";
import { SignMoonEclipse, SignSunCorona } from "@/components/dot/DotSymbols";
import { cn } from "@/lib/utils";

/**
 * Reimagined glassmorphic celestial theme switch.
 * Defaults to Dark Ink (`isDark = true`) with SSR-consistent aria-label and smooth icon rotation.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [isDark, setIsDark] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("dot-theme", next ? "dark" : "light");
    } catch {
      /* ignore */
    }
  };

  const label = mounted && !isDark ? "Switch to dark mode" : "Switch to light mode";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "group relative inline-flex size-9 items-center justify-center rounded-full border border-glass-border bg-glass-bg text-foreground backdrop-blur-xl transition-all duration-200 hover:border-foreground/25 hover:bg-card active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {mounted && !isDark ? (
        <SignMoonEclipse className="transition-transform duration-300 group-hover:-rotate-12" />
      ) : (
        <SignSunCorona className="transition-transform duration-500 group-hover:rotate-45" />
      )}
    </button>
  );
}
