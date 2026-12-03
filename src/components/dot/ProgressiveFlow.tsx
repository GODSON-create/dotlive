import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Reusable Progressive Creation Flow Design System (Part C).
 * Replaces dense stacked web forms with focused 2–4 question animated steps,
 * automatic draft save-and-resume, conditional branching, smart selection cards,
 * searchable pickers, inline validation, and explicit final confirmation for
 * consequential actions.
 */

export interface ProgressiveStepConfig {
  id: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  /** Optional conditional predicate: return false to omit this step cleanly */
  condition?: () => boolean;
  /** Return an inline error string if current step input is invalid, or null when valid */
  validate?: () => string | null;
  /** Render the focused 2–4 question step body */
  render: (controls: { advance: () => void }) => ReactNode;
  /** Custom label for the primary next/continue button */
  nextLabel?: string;
  /** Marks final review / consequential submission step (never auto-submitted) */
  isReview?: boolean;
}

interface ProgressiveFlowProps {
  steps: ProgressiveStepConfig[];
  onSubmit: () => Promise<void> | void;
  submitting?: boolean;
  submitLabel?: string;
  draftSavedAt?: string | null;
  onResetDraft?: () => void;
  cancelSlot?: ReactNode;
  className?: string;
  compact?: boolean;
}

/**
 * Persists partial flow answers in localStorage for seamless Save & Resume.
 */
export function useProgressiveDraft<T extends Record<string, unknown>>(
  storageKey: string,
  initialValue: T,
) {
  // Always initialize identically on SSR and initial client render to prevent hydration mismatches,
  // then hydrate any saved localStorage draft cleanly after mount.
  const [state, setState] = useState<T>(initialValue);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { data?: Partial<T>; savedAt?: string };
      if (parsed.data && typeof parsed.data === "object") {
        setState((prev) => ({ ...prev, ...parsed.data }));
      }
      if (parsed.savedAt) {
        setSavedAt(parsed.savedAt);
      }
    } catch {
      // Ignore malformed local draft storage
    }
  }, [storageKey]);

  const patch = useCallback(
    (updates: Partial<T>) => {
      setState((prev) => {
        const next = { ...prev, ...updates };
        const ts = new Date().toISOString();
        try {
          localStorage.setItem(storageKey, JSON.stringify({ data: next, savedAt: ts }));
          setSavedAt(ts);
        } catch {
          /* ignore storage quota errors */
        }
        return next;
      });
    },
    [storageKey],
  );

  const clear = useCallback(() => {
    setState(initialValue);
    setSavedAt(null);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  }, [storageKey, initialValue]);

  return { state, patch, clear, savedAt };
}

export function ProgressiveFlow({
  steps,
  onSubmit,
  submitting = false,
  submitLabel = "Confirm & Submit",
  draftSavedAt,
  onResetDraft,
  cancelSlot,
  className,
  compact = false,
}: ProgressiveFlowProps) {
  const visibleSteps = useMemo(
    () => steps.filter((s) => (s.condition ? s.condition() : true)),
    [steps],
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [stepError, setStepError] = useState<string | null>(null);

  // Keep index valid if conditional steps change dynamically
  useEffect(() => {
    if (stepIndex >= visibleSteps.length && visibleSteps.length > 0) {
      setStepIndex(visibleSteps.length - 1);
    }
  }, [stepIndex, visibleSteps.length]);

  const currentStep = visibleSteps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === visibleSteps.length - 1;
  const progressPercent =
    visibleSteps.length > 0 ? Math.round(((stepIndex + 1) / visibleSteps.length) * 100) : 100;

  const goNext = useCallback(() => {
    if (!currentStep) return;
    if (currentStep.validate) {
      const err = currentStep.validate();
      if (err) {
        setStepError(err);
        return;
      }
    }
    setStepError(null);
    if (!isLast) {
      setDirection("forward");
      setStepIndex((i) => Math.min(i + 1, visibleSteps.length - 1));
    }
  }, [currentStep, isLast, visibleSteps.length]);

  const goBack = useCallback(() => {
    if (isFirst) return;
    setStepError(null);
    setDirection("backward");
    setStepIndex((i) => Math.max(i - 1, 0));
  }, [isFirst]);

  async function handleFinalSubmit() {
    if (currentStep?.validate) {
      const err = currentStep.validate();
      if (err) {
        setStepError(err);
        return;
      }
    }
    setStepError(null);
    await onSubmit();
  }

  if (!currentStep) return null;

  return (
    <div
      className={cn(
        "mx-auto w-full",
        compact ? "max-w-xl" : "max-w-2xl",
        className,
      )}
    >
      {/* Top Progress Header */}
      <div className="mb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {cancelSlot}
            <span className="rounded-full bg-muted px-2.5 py-1 font-semibold text-foreground tabular-nums">
              Step {stepIndex + 1} of {visibleSteps.length}
            </span>
            {currentStep.eyebrow && (
              <span className="font-medium text-muted-foreground">{currentStep.eyebrow}</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {draftSavedAt && (
              <span className="inline-flex items-center gap-1 text-[11px] text-primary">
                <Check className="size-3" />
                Draft auto-saved
              </span>
            )}
            {onResetDraft && draftSavedAt && (
              <button
                type="button"
                onClick={() => {
                  onResetDraft();
                  setStepIndex(0);
                  setStepError(null);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3" />
                Start fresh
              </button>
            )}
          </div>
        </div>

        {/* Segmented Progress Bar */}
        <div className="flex items-center gap-1.5" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
          {visibleSteps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              disabled={idx > stepIndex}
              onClick={() => {
                if (idx < stepIndex) {
                  setDirection("backward");
                  setStepError(null);
                  setStepIndex(idx);
                }
              }}
              aria-label={`Step ${idx + 1}: ${s.title}`}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-all duration-300",
                idx < stepIndex && "bg-primary cursor-pointer",
                idx === stepIndex && "bg-primary/90",
                idx > stepIndex && "bg-border cursor-default",
              )}
            />
          ))}
        </div>
      </div>

      {/* Focused Animated Step Surface */}
      <div
        className={cn(
          "overflow-hidden rounded-[28px] border border-border bg-card shadow-sm",
          compact ? "p-5 sm:p-6" : "p-6 sm:p-8",
        )}
      >
        <div
          key={currentStep.id}
          className={cn(
            "space-y-6 motion-reduce:animate-none",
            direction === "forward"
              ? "animate-in fade-in-0 slide-in-from-right-4 duration-200"
              : "animate-in fade-in-0 slide-in-from-left-4 duration-200",
          )}
        >
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {currentStep.title}
            </h2>
            {currentStep.subtitle && (
              <p className="text-sm text-muted-foreground">{currentStep.subtitle}</p>
            )}
          </div>

          <div className="space-y-5">{currentStep.render({ advance: goNext })}</div>

          {stepError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[14px] border border-destructive/30 bg-destructive/8 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{stepError}</span>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-5">
            {!isFirst ? (
              <Button
                type="button"
                variant="ghost"
                onClick={goBack}
                disabled={submitting}
                className="h-11 rounded-full px-4 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-4" />
                Back
              </Button>
            ) : (
              <div />
            )}

            {isLast ? (
              <Button
                type="button"
                variant="default"
                onClick={handleFinalSubmit}
                disabled={submitting}
                className="h-11 rounded-full px-6 font-semibold"
              >
                {submitting ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                {submitLabel}
              </Button>
            ) : (
              <Button
                type="button"
                variant="default"
                onClick={goNext}
                className="h-11 rounded-full px-6 font-semibold"
              >
                {currentStep.nextLabel ?? "Continue"}
                <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Smart Selection Cards (Part C2 — replaces dropdowns & radio stacks) */
export interface SelectionOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: LucideIcon;
  badge?: string;
}

export function FlowSelectionCards<T extends string>({
  options,
  value,
  onChange,
  columns = 2,
  autoAdvance,
}: {
  options: SelectionOption<T>[];
  value: T;
  onChange: (next: T) => void;
  columns?: 1 | 2 | 3;
  autoAdvance?: () => void;
}) {
  return (
    <div
      className={cn(
        "grid gap-2.5",
        columns === 1 && "grid-cols-1",
        columns === 2 && "grid-cols-1 sm:grid-cols-2",
        columns === 3 && "grid-cols-2 sm:grid-cols-3",
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              onChange(opt.value);
              if (autoAdvance) {
                setTimeout(autoAdvance, 160);
              }
            }}
            className={cn(
              "group flex items-start justify-between gap-3 rounded-[18px] border p-4 text-left transition-all duration-150",
              selected
                ? "border-primary bg-primary/[0.08] ring-1 ring-primary/40"
                : "border-border bg-surface-elevated/40 hover:border-foreground/25 hover:bg-muted/50",
            )}
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                {Icon && (
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      selected ? "text-primary" : "text-muted-foreground",
                    )}
                    strokeWidth={1.85}
                  />
                )}
                <p className="text-sm font-semibold text-foreground">{opt.label}</p>
              </div>
              {opt.description && (
                <p className="text-xs leading-relaxed text-muted-foreground">{opt.description}</p>
              )}
              {opt.badge && (
                <span className="inline-flex rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold text-gold">
                  {opt.badge}
                </span>
              )}
            </div>
            <span
              className={cn(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card",
              )}
            >
              {selected && <Check className="size-3" strokeWidth={2.5} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Searchable Pill Choice Selector (Part C3 — replaces giant country/sector dropdowns) */
export function FlowSearchSelect({
  options,
  value,
  onChange,
  placeholder = "Filter options…",
  maxInitial = 12,
}: {
  options: readonly string[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  maxInitial?: number;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? options.filter((o) => o.toLowerCase().includes(q)) : [...options];
    if (!q && list.length > maxInitial) {
      const top = list.slice(0, maxInitial);
      if (value && !top.includes(value) && options.includes(value)) {
        return [value, ...top.slice(0, maxInitial - 1)];
      }
      return top;
    }
    return list;
  }, [options, query, value, maxInitial]);

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="h-10 rounded-full pl-10 text-sm"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {filtered.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={cn(
                "h-9 rounded-full border px-3.5 text-xs font-medium transition-all",
                active
                  ? "border-primary bg-primary text-primary-foreground font-semibold"
                  : "border-border bg-surface-elevated/50 text-foreground hover:border-foreground/30",
              )}
            >
              {opt}
            </button>
          );
        })}
        {!query && options.length > maxInitial && (
          <span className="self-center px-1 text-[11px] text-muted-foreground">
            Type to search all {options.length} options
          </span>
        )}
      </div>
    </div>
  );
}

/** Concise Final Review Summary Card (Part C1 & C3) */
export function FlowReviewCard({
  rows,
  notice,
}: {
  rows: { label: string; value: string; mono?: boolean }[];
  notice?: string;
}) {
  return (
    <div className="space-y-4">
      <div className="divide-y divide-border/70 rounded-[20px] border border-border bg-surface-elevated/45 px-4">
        {rows.map((r) => (
          <div key={r.label} className="flex items-start justify-between gap-4 py-3 text-sm">
            <span className="shrink-0 text-xs font-medium text-muted-foreground">{r.label}</span>
            <span
              className={cn(
                "text-right font-medium text-foreground",
                r.mono && "font-mono text-xs",
              )}
            >
              {r.value || "—"}
            </span>
          </div>
        ))}
      </div>
      {notice && (
        <div className="flex items-start gap-2.5 rounded-[14px] border border-primary/25 bg-primary/[0.06] px-3.5 py-3 text-xs text-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}

/** Reusable File & Evidence Upload Trigger (Part C3) */
export function FlowFileUploadField({
  label,
  hint,
  accept = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp",
  fileName,
  uploading,
  onFileSelected,
}: {
  label: string;
  hint?: string;
  accept?: string;
  fileName?: string | null;
  uploading?: boolean;
  onFileSelected: (file: File) => void;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-border bg-surface-elevated/40 p-5 text-center transition-colors hover:border-primary/40 hover:bg-muted/40">
      <input
        type="file"
        accept={accept}
        className="sr-only"
        disabled={uploading}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFileSelected(f);
        }}
      />
      <span className="flex size-10 items-center justify-center rounded-full bg-primary/12 text-primary">
        {uploading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Upload className="size-4" strokeWidth={1.85} />
        )}
      </span>
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-foreground">{fileName || label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </label>
  );
}
