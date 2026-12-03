import { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  FlowReviewCard,
  FlowSearchSelect,
  FlowSelectionCards,
  ProgressiveFlow,
  useProgressiveDraft,
  type ProgressiveStepConfig,
} from "@/components/dot/ProgressiveFlow";
import { DotCapsuleButton } from "@/components/dot/DotButtons";
import { LiveDotSign, SparkHallmark } from "@/components/dot/DotSymbols";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import {
  BUILDER_ROLE_OPTIONS,
  DOT_BUILD_COUNTRIES,
  DOT_BUILD_INDUSTRIES,
  RESOURCE_PRIORITY_OPTIONS,
  VENTURE_STAGE_OPTIONS,
  type DotBuildRole,
  type DotBuildStage,
} from "@/lib/dot-build-waitlist";
import { joinDotBuildWaitlistFn } from "@/lib/dot-build-waitlist.functions";
import { cn } from "@/lib/utils";

interface WaitlistDraftState extends Record<string, unknown> {
  fullName: string;
  email: string;
  phoneOrWhatsapp: string;
  country: string;
  city: string;
  builderRole: DotBuildRole;
  ventureName: string;
  industry: string;
  ventureStage: DotBuildStage;
  problemAndSolution: string;
  resourcePriorities: string[];
  websiteOrLink: string;
  acknowledgedTerms: boolean;
  companyFaxTrap: string;
}

const INITIAL_DRAFT: WaitlistDraftState = {
  fullName: "",
  email: "",
  phoneOrWhatsapp: "",
  country: "Nigeria",
  city: "",
  builderRole: "founder",
  ventureName: "",
  industry: "Artificial Intelligence",
  ventureStage: "prototype_mvp",
  problemAndSolution: "",
  resourcePriorities: ["GRIOT AI & AI tools", "Mentorship & expert guidance"],
  websiteOrLink: "",
  acknowledgedTerms: false,
  companyFaxTrap: "",
};

export function DotBuildWaitlistFlow({
  selectedIndustry,
}: {
  selectedIndustry?: string | null;
}) {
  const { user, profile } = useAuth();
  const { state, patch, clear, savedAt } = useProgressiveDraft<WaitlistDraftState>(
    "dot_build_2027_waitlist_v1",
    INITIAL_DRAFT,
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    referenceCode: string;
    alreadyRegistered: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Pre-fill signed-in builder identity if fields are blank
  useEffect(() => {
    const updates: Partial<WaitlistDraftState> = {};
    if (!state.email && (user?.email || profile?.email)) {
      updates.email = user?.email ?? profile?.email ?? "";
    }
    if (!state.fullName && profile?.name) {
      updates.fullName = profile.name;
    }
    if (!state.phoneOrWhatsapp && (profile?.whatsapp || profile?.phone)) {
      updates.phoneOrWhatsapp = profile.whatsapp ?? profile.phone ?? "";
    }
    if (!state.city && profile?.location) {
      updates.city = profile.location;
    }
    if (!state.websiteOrLink && profile?.website) {
      updates.websiteOrLink = profile.website;
    }
    if (Object.keys(updates).length > 0) {
      patch(updates);
    }
  }, [
    user?.email,
    profile?.email,
    profile?.name,
    profile?.whatsapp,
    profile?.phone,
    profile?.location,
    profile?.website,
    state.email,
    state.fullName,
    state.phoneOrWhatsapp,
    state.city,
    state.websiteOrLink,
    patch,
  ]);

  // Sync industry chip clicked on page
  useEffect(() => {
    if (selectedIndustry && selectedIndustry !== state.industry) {
      patch({ industry: selectedIndustry });
    }
  }, [selectedIndustry, state.industry, patch]);

  function toggleResourcePriority(item: string) {
    const current = Array.isArray(state.resourcePriorities) ? state.resourcePriorities : [];
    if (current.includes(item)) {
      patch({ resourcePriorities: current.filter((x) => x !== item) });
      return;
    }
    if (current.length >= 4) {
      toast.info("Select up to 4 top resource priorities");
      return;
    }
    patch({ resourcePriorities: [...current, item] });
  }

  const roleLabel =
    BUILDER_ROLE_OPTIONS.find((r) => r.value === state.builderRole)?.label ?? state.builderRole;
  const stageLabel =
    VENTURE_STAGE_OPTIONS.find((s) => s.value === state.ventureStage)?.label ?? state.ventureStage;

  const steps: ProgressiveStepConfig[] = [
    {
      id: "builder-identity",
      eyebrow: "DOT BUILD 2027 · Free Waitlist",
      title: "Tell us who is building",
      subtitle:
        "Express your interest in DOT BUILD 2027 and establish your builder contact details.",
      nextLabel: "Continue to venture details",
      validate: () => {
        if (state.fullName.trim().length < 2) {
          return "Please enter your full name (at least 2 characters).";
        }
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim());
        if (!emailOk) {
          return "Please enter a valid email address so we can send evaluation updates.";
        }
        if (state.country.trim().length < 2) {
          return "Please choose your primary country.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          {/* Anti-bot honeypot (visually hidden from human builders) */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="dot-build-company-fax">Company Fax</label>
            <input
              id="dot-build-company-fax"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={state.companyFaxTrap}
              onChange={(e) => patch({ companyFaxTrap: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="waitlist-full-name">Full name *</Label>
              <Input
                id="waitlist-full-name"
                placeholder="Adaeze Okafor"
                value={state.fullName}
                onChange={(e) => patch({ fullName: e.target.value })}
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="waitlist-email">Email address *</Label>
              <Input
                id="waitlist-email"
                type="email"
                placeholder="you@venture.com"
                value={state.email}
                onChange={(e) => patch({ email: e.target.value })}
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="waitlist-phone">WhatsApp or phone (optional)</Label>
              <Input
                id="waitlist-phone"
                type="tel"
                placeholder="+234 800 000 0000"
                value={state.phoneOrWhatsapp}
                onChange={(e) => patch({ phoneOrWhatsapp: e.target.value })}
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="waitlist-city">City / hub (optional)</Label>
              <Input
                id="waitlist-city"
                placeholder="Lagos, Nairobi, Cape Town…"
                value={state.city}
                onChange={(e) => patch({ city: e.target.value })}
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Primary country *</Label>
            <FlowSearchSelect
              options={DOT_BUILD_COUNTRIES}
              value={state.country}
              onChange={(country) => patch({ country })}
              placeholder="Search country…"
              maxInitial={10}
            />
          </div>

          <div className="space-y-2">
            <Label>Your role as a builder *</Label>
            <FlowSelectionCards
              options={[...BUILDER_ROLE_OPTIONS]}
              value={state.builderRole}
              onChange={(builderRole) => patch({ builderRole })}
              columns={2}
            />
          </div>
        </div>
      ),
    },
    {
      id: "venture-overview",
      eyebrow: "Preliminary Venture Profile",
      title: "Where is your venture today?",
      subtitle:
        "Whether you are developing a first product or advancing an existing company, share your sector and stage.",
      nextLabel: "Continue to what you're building",
      validate: () => {
        if (state.industry.trim().length < 2) {
          return "Please select the primary industry for your product or venture.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="waitlist-venture-name">
              Venture, product, or project name (optional if still forming)
            </Label>
            <Input
              id="waitlist-venture-name"
              placeholder="e.g. AgroGrid Systems"
              value={state.ventureName}
              onChange={(e) => patch({ ventureName: e.target.value })}
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label>Primary industry *</Label>
            <FlowSearchSelect
              options={DOT_BUILD_INDUSTRIES}
              value={state.industry}
              onChange={(industry) => patch({ industry })}
              placeholder="Filter industries…"
              maxInitial={13}
            />
          </div>

          <div className="space-y-2">
            <Label>Current development stage *</Label>
            <FlowSelectionCards
              options={[...VENTURE_STAGE_OPTIONS]}
              value={state.ventureStage}
              onChange={(ventureStage) => patch({ ventureStage })}
              columns={2}
            />
          </div>
        </div>
      ),
    },
    {
      id: "execution-and-resources",
      eyebrow: "Solution & Resource Priorities",
      title: "What problem are you solving?",
      subtitle:
        "Share preliminary information about what you are building and which ecosystem resources matter most.",
      nextLabel: "Review waitlist entry",
      validate: () => {
        if (state.problemAndSolution.trim().length < 20) {
          return "Please share at least a brief sentence (20+ characters) on the problem and solution you are building.";
        }
        if (state.problemAndSolution.trim().length > 2000) {
          return "Please keep your preliminary summary under 2,000 characters.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="waitlist-summary">Problem & what you are building *</Label>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {state.problemAndSolution.trim().length} / 2,000
              </span>
            </div>
            <Textarea
              id="waitlist-summary"
              rows={4}
              placeholder="Describe the real-world problem you are addressing, what product or business you are building, and any progress achieved so far…"
              value={state.problemAndSolution}
              onChange={(e) => patch({ problemAndSolution: e.target.value })}
              className="rounded-2xl resize-none"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="waitlist-link">
              Product link, demo, or repository (optional)
            </Label>
            <Input
              id="waitlist-link"
              placeholder="https://…"
              value={state.websiteOrLink}
              onChange={(e) => patch({ websiteOrLink: e.target.value })}
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label>Top resource priorities (choose up to 4)</Label>
              <span className="font-mono text-[11px] text-primary">
                {state.resourcePriorities.length}/4 selected
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {RESOURCE_PRIORITY_OPTIONS.map((item) => {
                const active = state.resourcePriorities.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleResourcePriority(item)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-left text-xs font-medium transition-all",
                      active
                        ? "border-[#121A17]/30 bg-bento-volt text-bento-volt-fg font-semibold shadow-xs"
                        : "border-border bg-surface-elevated/45 text-foreground hover:border-foreground/30",
                    )}
                  >
                    {active && <Check className="size-3.5 shrink-0" strokeWidth={2.5} />}
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "review-and-confirm",
      eyebrow: "Final Confirmation",
      title: "Confirm your free waitlist entry",
      subtitle:
        "Review your preliminary venture details and programme terms before joining the DOT BUILD 2027 waitlist.",
      isReview: true,
      validate: () => {
        if (!state.acknowledgedTerms) {
          return "Please confirm that you understand the waitlist and official application stage terms.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          <FlowReviewCard
            rows={[
              { label: "Builder", value: `${state.fullName.trim()} (${roleLabel})` },
              { label: "Email", value: state.email.trim(), mono: true },
              {
                label: "Location",
                value: [state.city.trim(), state.country.trim()].filter(Boolean).join(", "),
              },
              {
                label: "Venture / Project",
                value: state.ventureName.trim() || "Early builder / venture in formation",
              },
              { label: "Industry & Stage", value: `${state.industry} · ${stageLabel}` },
              {
                label: "Resource Priorities",
                value:
                  state.resourcePriorities.length > 0
                    ? state.resourcePriorities.join(" · ")
                    : "Assessed during programme evaluation",
              },
            ]}
            notice="Joining the DOT BUILD 2027 waitlist is 100% free — no payment is collected at this stage."
          />

          <label className="flex cursor-pointer items-start gap-3 rounded-[18px] border border-border bg-surface-elevated/50 p-4 text-xs leading-relaxed text-foreground transition-colors hover:border-primary/40">
            <input
              type="checkbox"
              checked={Boolean(state.acknowledgedTerms)}
              onChange={(e) => patch({ acknowledgedTerms: e.target.checked })}
              className="mt-0.5 size-4 shrink-0 rounded border-border accent-primary"
            />
            <span>
              I understand that joining the <strong>DOT BUILD 2027</strong> waitlist is completely
              free, does not guarantee an invitation or admission into the programme, and that
              candidates invited to the official application stage will be required to complete the
              formal venture application and make the <strong>$200 application commitment per venture</strong>.
            </span>
          </label>
        </div>
      ),
    },
  ];

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const res = await joinDotBuildWaitlistFn({
        data: {
          fullName: state.fullName,
          email: state.email,
          phoneOrWhatsapp: state.phoneOrWhatsapp,
          country: state.country,
          city: state.city,
          builderRole: state.builderRole,
          ventureName: state.ventureName,
          industry: state.industry,
          ventureStage: state.ventureStage,
          problemAndSolution: state.problemAndSolution,
          resourcePriorities: state.resourcePriorities,
          websiteOrLink: state.websiteOrLink,
          acknowledgedTerms: state.acknowledgedTerms,
          companyFaxTrap: state.companyFaxTrap,
        },
      });
      setSubmitResult({
        referenceCode: res.referenceCode,
        alreadyRegistered: res.alreadyRegistered,
      });
      clear();
      toast.success(
        res.alreadyRegistered
          ? "Your DOT BUILD 2027 waitlist record has been updated."
          : "You're on the DOT BUILD 2027 waitlist!",
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not complete waitlist registration. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyReference() {
    if (!submitResult?.referenceCode) return;
    try {
      await navigator.clipboard.writeText(submitResult.referenceCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* ignore clipboard error */
    }
  }

  if (submitResult) {
    return (
      <div className="mx-auto max-w-2xl rounded-[32px] border border-[#121A17]/25 bg-bento-dark p-7 text-bento-dark-fg shadow-[0_24px_56px_-24px_rgba(0,0,0,0.65)] sm:p-10">
        <div className="space-y-5 text-center">
          <span className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-bento-volt">
            <LiveDotSign tone="volt" pulse />
            <span>
              {submitResult.alreadyRegistered
                ? "Waitlist Entry Updated"
                : "Free Waitlist Confirmed"}
            </span>
            <SparkHallmark className="size-3.5 text-bento-volt" />
          </span>

          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-bento-volt text-bento-volt-fg shadow-lg">
            <CheckCircle2 className="size-7" strokeWidth={2.2} />
          </div>

          <h3 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-white sm:text-3xl">
            You are registered for DOT BUILD 2027 initial evaluation.
          </h3>

          <p className="mx-auto max-w-lg text-sm leading-relaxed text-white/75">
            Keep your waitlist reference code below. Our evaluation team will review preliminary
            venture submissions and notify invited builders ahead of the official application stage.
          </p>

          <div className="mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3">
            <div className="text-left">
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                Waitlist Reference
              </p>
              <p className="font-mono text-lg font-bold tracking-wider text-bento-volt">
                {submitResult.referenceCode}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyReference}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              {copied ? <Check className="size-3.5 text-bento-volt" /> : <Copy className="size-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <DotCapsuleButton to="/start" variant="volt" size="md" showArrow>
              Open or create your free DOT workspace
            </DotCapsuleButton>
            <button
              type="button"
              onClick={() => setSubmitResult(null)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white/70 transition-colors hover:text-white"
            >
              <Sparkles className="size-3.5" />
              <span>Register another venture</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ProgressiveFlow
      steps={steps}
      onSubmit={handleSubmit}
      submitting={submitting}
      submitLabel="Join the Free Waitlist"
      draftSavedAt={savedAt}
      onResetDraft={clear}
    />
  );
}
