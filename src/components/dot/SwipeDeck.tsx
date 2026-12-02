import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SwipeDeckSlide {
  id: string;
  label: string;
  shortLabel?: string;
  icon?: LucideIcon;
  badge?: string | number;
  content: ReactNode;
}

interface SwipeDeckProps {
  slides: SwipeDeckSlide[];
  activeId?: string;
  defaultSlideId?: string;
  onSlideChange?: (slideId: string, index: number) => void;
  ariaLabel?: string;
  showSwipeHint?: boolean;
  className?: string;
  /** Optional key to persist active slide across back/forward navigation */
  persistKey?: string;
}

/**
 * Reusable Swipeable Application Screen Deck.
 * - Mobile-first horizontal touch swipe with vertical-scroll intent lock
 * - Visible section pill switcher, pagination dots, and desktop prev/next arrows
 * - Keyboard ArrowLeft/ArrowRight navigation (ignored when typing in inputs)
 * - Respects prefers-reduced-motion
 */
export function SwipeDeck({
  slides,
  activeId,
  defaultSlideId,
  onSlideChange,
  ariaLabel = "Workspace views",
  showSwipeHint = true,
  className,
  persistKey,
}: SwipeDeckProps) {
  const [internalId, setInternalId] = useState<string>(() => {
    if (activeId) return activeId;
    if (persistKey && typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem(`dot-deck:${persistKey}`);
        if (stored && slides.some((s) => s.id === stored)) return stored;
      } catch {
        /* ignore */
      }
    }
    return defaultSlideId && slides.some((s) => s.id === defaultSlideId)
      ? defaultSlideId
      : (slides[0]?.id ?? "");
  });

  const currentId = activeId ?? internalId;
  const currentIndex = Math.max(
    0,
    slides.findIndex((s) => s.id === currentId),
  );

  const [direction, setDirection] = useState<"left" | "right" | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const touchDeltaX = useRef<number>(0);
  const lockedHorizontal = useRef<boolean | null>(null);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= slides.length || nextIndex === currentIndex) return;
      setDirection(nextIndex > currentIndex ? "left" : "right");
      const target = slides[nextIndex];
      if (!activeId) setInternalId(target.id);
      if (persistKey && typeof window !== "undefined") {
        try {
          sessionStorage.setItem(`dot-deck:${persistKey}`, target.id);
        } catch {
          /* ignore */
        }
      }
      onSlideChange?.(target.id, nextIndex);
    },
    [slides, currentIndex, activeId, persistKey, onSlideChange],
  );

  // Keyboard accessibility (ArrowLeft / ArrowRight when not inside form controls)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key === "ArrowRight") {
        goToIndex(currentIndex + 1);
      } else if (e.key === "ArrowLeft") {
        goToIndex(currentIndex - 1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentIndex, goToIndex]);

  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    touchDeltaX.current = 0;
    lockedHorizontal.current = null;
  }

  function onTouchMove(e: TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (lockedHorizontal.current === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      lockedHorizontal.current = Math.abs(dx) > Math.abs(dy) * 1.15;
    }
    if (lockedHorizontal.current) {
      touchDeltaX.current = dx;
    }
  }

  function onTouchEnd() {
    if (lockedHorizontal.current && Math.abs(touchDeltaX.current) > 52) {
      if (touchDeltaX.current < 0) {
        goToIndex(currentIndex + 1);
      } else {
        goToIndex(currentIndex - 1);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
    touchDeltaX.current = 0;
    lockedHorizontal.current = null;
  }

  const activeSlide = slides[currentIndex];
  if (!activeSlide) return null;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Top Pill Navigation Bar + Desktop Arrows */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          {slides.map((slide, idx) => {
            const active = idx === currentIndex;
            const Icon = slide.icon;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => goToIndex(idx)}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all duration-200",
                  active
                    ? "border-hero-ink bg-hero-ink text-hero-ink-foreground shadow-xs dark:border-primary dark:bg-primary dark:text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground",
                )}
              >
                {Icon && <Icon className="size-3.5 shrink-0" strokeWidth={1.8} />}
                <span>{slide.shortLabel ?? slide.label}</span>
                {slide.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      active ? "bg-white/20 text-current dark:bg-black/20" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {slide.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop Explicit Prev/Next Controls */}
        <div className="hidden shrink-0 items-center gap-1 sm:flex">
          <button
            type="button"
            aria-label="Previous view"
            disabled={currentIndex === 0}
            onClick={() => goToIndex(currentIndex - 1)}
            className="flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-35"
          >
            <ChevronLeft className="size-4" strokeWidth={1.85} />
          </button>
          <span className="min-w-12 text-center text-xs font-medium text-muted-foreground tabular-nums">
            {currentIndex + 1} / {slides.length}
          </span>
          <button
            type="button"
            aria-label="Next view"
            disabled={currentIndex === slides.length - 1}
            onClick={() => goToIndex(currentIndex + 1)}
            className="flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-35"
          >
            <ChevronRight className="size-4" strokeWidth={1.85} />
          </button>
        </div>
      </div>

      {/* Swipeable Active Slide Canvas */}
      <div
        role="tabpanel"
        aria-label={activeSlide.label}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        className="relative overflow-hidden"
      >
        <div
          key={activeSlide.id}
          className={cn(
            "motion-reduce:animate-none",
            direction === "left" && "animate-in fade-in-0 slide-in-from-right-4 duration-200",
            direction === "right" && "animate-in fade-in-0 slide-in-from-left-4 duration-200",
            direction === null && "animate-in fade-in-0 duration-150",
          )}
        >
          {activeSlide.content}
        </div>
      </div>

      {/* Bottom Pagination Dots + Mobile Swipe Cue */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              onClick={() => goToIndex(idx)}
              className={cn(
                "h-1.5 rounded-full transition-all duration-200",
                idx === currentIndex
                  ? "w-6 bg-primary"
                  : "w-1.5 bg-border hover:bg-muted-foreground/50",
              )}
            />
          ))}
        </div>

        {showSwipeHint && slides.length > 1 && (
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="sm:hidden">Swipe left or right to switch views</span>
            {currentIndex < slides.length - 1 && (
              <button
                type="button"
                onClick={() => goToIndex(currentIndex + 1)}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                Next: {slides[currentIndex + 1].shortLabel ?? slides[currentIndex + 1].label}
                <ChevronRight className="size-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
