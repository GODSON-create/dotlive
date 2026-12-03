import { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, Sparkles, Users, Layers } from "lucide-react";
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
  BUILDER_EXPERIENCE_OPTIONS,
  BUILDER_ROLE_OPTIONS,
  BUILDER_SKILL_OPTIONS,
  DOT_BUILD_COUNTRIES,
  DOT_BUILD_ENTRY_ROUTES,
  DOT_BUILD_INDUSTRIES,
  RESOURCE_PRIORITY_OPTIONS,
  VENTURE_STAGE_OPTIONS,
  type BuilderExperienceLevel,
  type DotBuildEntryRoute,
  type DotBuildRole,
  type DotBuildStage,
} from "@/lib/dot-build-waitlist";
import { joinDotBuildWaitlistFn } from "@/lib/dot-build-waitlist.functions";
import { cn } from "@/lib/utils";

interface WaitlistDraftState extends Record<string, unknown> {
  entryRoute: DotBuildEntryRoute;
  fullName: string;
  email: string;
  phoneOrWhatsapp: string;
  country: string;
  city: string;
  builderRole: DotBuildRole;
  experienceLevel: BuilderExperienceLevel;
  weeklyAvailabilityHours: number;
  skills: string[];
  ventureName: string;
  teamSize: number;
  teamRolesSummary: string;
  industry: string;
  ventureStage: DotBuildStage;
  problemAndSolution: string;
  resourcePriorities: string[];
  websiteOrLink: string;
  acknowledgedTerms: boolean;
  companyFaxTrap: string;
}

const INITIAL_DRAFT: WaitlistDraftState = {
  entryRoute: "existing_venture",
  fullName: "",
  email: "",
  phoneOrWhatsapp: "",
  country: "Nigeria",
  city: "",
  builderRole: "founder",
  experienceLevel: "mid_level",
  weeklyAvailabilityHours: 20,
  skills: ["AI & LLM Systems", "Full-Stack Engineering"],
  ventureName: "",
  teamSize: 2,
  teamRolesSummary: "",
  industry: "Energy & Oil and Gas",
  ventureStage: "prototype_mvp",
  problemAndSolution: "",
  resourcePriorities: [
    "DOT BUILD practical curriculum ($10,000 stated value)",
    "GRIOT AI Premium (3 months)",
  ],
  websiteOrLink: "",
  acknowledgedTerms: false,
  companyFaxTrap: "",
};

export function DotBuildWaitlistFlow({
  selectedIndustry,
  selectedRoute,
}: {
  selectedIndustry?: string | null;
  selectedRoute?: DotBuildEntryRoute | null;
}) {
  const { user, profile } = useAuth();
  const { state, patch, clear, savedAt } = useProgressiveDraft<WaitlistDraftState>(
    "dot_build_2027_waitlist_v2",
    INITIAL_DRAFT,
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    referenceCode: string;
    alreadyRegistered: boolean;
    entryRoute: DotBuildEntryRoute;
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

  useEffect(() => {
    if (selectedIndustry && selectedIndustry !== state.industry) {
      patch({ industry: selectedIndustry });
    }
  }, [selectedIndustry, state.industry, patch]);

  useEffect(() => {
    if (selectedRoute && selectedRoute !== state.entryRoute) {
      patch({ entryRoute: selectedRoute });
    }
  }, [selectedRoute, state.entryRoute, patch]);

  function toggleArrayField(field: "skills" | "resourcePriorities", item: string, max: number) {
    const current = Array.isArray(state[field]) ? (state[field] as string[]) : [];
    if (current.includes(item)) {
      patch({ [field]: current.filter((x) => x !== item) } as Partial<WaitlistDraftState>);
      return;
    }
    if (current.length >= max) {
      toast.info(`Select up to ${max} items`);
      return;
    }
    patch({ [field]: [...current, item] } as Partial<WaitlistDraftState>);
  }

  const isIndividualRoute = state.entryRoute === "individual_builder";
  const routeMeta =
    DOT_BUILD_ENTRY_ROUTES.find((r) => r.value === state.entryRoute) ?? DOT_BUILD_ENTRY_ROUTES[0];
  const roleLabel =
    BUILDER_ROLE_OPTIONS.find((r) => r.value === state.builderRole)?.label ?? state.builderRole;
  const stageLabel =
    VENTURE_STAGE_OPTIONS.find((s) => s.value === state.ventureStage)?.label ?? state.ventureStage;
  const expLabel =
    BUILDER_EXPERIENCE_OPTIONS.find((e) => e.value === state.experienceLevel)?.label ??
    state.experienceLevel;

  const steps: ProgressiveStepConfig[] = [
    {
      id: "entry-route-and-identity",
      eyebrow: "Step 1 · Entry Route & Identity",
      title: "Choose your DOT BUILD 2027 route",
      subtitle:
        "DOT BUILD 2027 admits 10,000 individual builders through two distinct routes. Select how you are entering.",
      nextLabel: "Continue to skills & industry",
      validate: () => {
        if (state.fullName.trim().length < 2) {
          return "Please enter your full name (at least 2 characters).";
        }
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim());
        if (!emailOk) {
          return "Please enter a valid email address for preliminary evaluation updates.";
        }
        if (state.country.trim().length < 2) {
          return "Please choose your primary country.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          {/* Anti-bot honeypot */}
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

          <div className="grid gap-3 sm:grid-cols-2">
            {DOT_BUILD_ENTRY_ROUTES.map((route) => {
              const active = state.entryRoute === route.value;
              const Icon = route.value === "existing_venture" ? Layers : Users;
              return (
                <button
                  key={route.value}
                  type="button"
                  onClick={() => patch({ entryRoute: route.value })}
                  className={cn(
                    "flex flex-col justify-between rounded-2xl border p-4 text-left transition-all",
                    active
                      ? "border-primary bg-primary/10 shadow-xs"
                      : "border-border bg-surface-elevated/40 hover:border-foreground/30",
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
                        <Icon className="size-3.5" />
                        {route.code}
                      </span>
                      {active && (
                        <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <p className="font-display text-base font-bold text-foreground">
                      {route.label}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {route.description}
                    </p>
                  </div>
                  <p className="mt-3 border-t border-border/60 pt-2.5 text-[11px] font-medium text-foreground/85">
                    {route.feeDisclosure}
                  </p>
                </button>
              );
            })}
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
              <Label htmlFor="waitlist-city">City / region (optional)</Label>
              <Input
                id="waitlist-city"
                placeholder="Lagos, Nairobi, Port Harcourt…"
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
        </div>
      ),
    },
    {
      id: "skills-and-industry",
      eyebrow: "Step 2 · Capabilities & Target Sector",
      title: isIndividualRoute
        ? "Share your builder capabilities & availability"
        : "Share your venture team & industry focus",
      subtitle: isIndividualRoute
        ? "We use your skills, domain experience, and weekly availability to surface complementary venture teams."
        : "Specify the operational industry you are automating, your current team, and execution stage.",
      nextLabel: "Continue to problem & resources",
      validate: () => {
        if (state.industry.trim().length < 2) {
          return "Please select the primary industry you are targeting.";
        }
        if (isIndividualRoute && state.skills.length === 0) {
          return "Select at least one core skill so DOT can match you with complementary venture teams.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Primary builder role *</Label>
            <FlowSelectionCards
              options={[...BUILDER_ROLE_OPTIONS]}
              value={state.builderRole}
              onChange={(builderRole) => patch({ builderRole })}
              columns={2}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Core skills {isIndividualRoute ? "*" : "(choose up to 5)"}</Label>
              <span className="font-mono text-[11px] text-primary">
                {state.skills.length}/5 selected
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {BUILDER_SKILL_OPTIONS.map((skill) => {
                const active = state.skills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleArrayField("skills", skill, 5)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                      active
                        ? "border-primary bg-primary text-primary-foreground font-semibold"
                        : "border-border bg-surface-elevated/45 text-foreground hover:border-foreground/30",
                    )}
                  >
                    {active && <Check className="size-3 shrink-0" strokeWidth={2.5} />}
                    <span>{skill}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Experience level</Label>
              <FlowSelectionCards
                options={[...BUILDER_EXPERIENCE_OPTIONS]}
                value={state.experienceLevel}
                onChange={(experienceLevel) => patch({ experienceLevel })}
                columns={1}
              />
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="waitlist-availability">
                  Weekly commitment during the 90 days (hours/week)
                </Label>
                <Input
                  id="waitlist-availability"
                  type="number"
                  min={5}
                  max={80}
                  value={state.weeklyAvailabilityHours}
                  onChange={(e) =>
                    patch({
                      weeklyAvailabilityHours: Math.max(
                        5,
                        Math.min(80, Number(e.target.value) || 20),
                      ),
                    })
                  }
                  className="h-11 rounded-xl"
                />
              </div>

              {!isIndividualRoute && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="waitlist-venture-name">Venture or company name</Label>
                    <Input
                      id="waitlist-venture-name"
                      placeholder="e.g. GridPulse Energy Systems"
                      value={state.ventureName}
                      onChange={(e) => patch({ ventureName: e.target.value })}
                      className="h-11 rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="waitlist-team-size">Team size</Label>
                      <Input
                        id="waitlist-team-size"
                        type="number"
                        min={1}
                        max={50}
                        value={state.teamSize}
                        onChange={(e) =>
                          patch({
                            teamSize: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                          })
                        }
                        className="h-10 rounded-xl"
                      />
                    </div>
                    <div className="col-span-2 space-y-1.5">
                      <Label htmlFor="waitlist-team-roles">Team roles / open gaps</Label>
                      <Input
                        id="waitlist-team-roles"
                        placeholder="e.g. 2 engineers, seeking ML + ops"
                        value={state.teamRolesSummary}
                        onChange={(e) => patch({ teamRolesSummary: e.target.value })}
                        className="h-10 rounded-xl"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Primary target industry *</Label>
            <FlowSearchSelect
              options={DOT_BUILD_INDUSTRIES}
              value={state.industry}
              onChange={(industry) => patch({ industry })}
              placeholder="Filter operational industries…"
              maxInitial={12}
            />
          </div>

          <div className="space-y-2">
            <Label>Current execution stage *</Label>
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
      id: "problem-and-resources",
      eyebrow: "Step 3 · Operational Problem & Package Priorities",
      title: isIndividualRoute
        ? "What industry problems do you want to automate?"
        : "Describe the operational problem & AI solution",
      subtitle:
        "Focus on real operational workflows, measurable productivity/cost/output improvements — not shallow AI wrappers.",
      nextLabel: "Review waitlist entry",
      validate: () => {
        if (state.problemAndSolution.trim().length < 20) {
          return "Share at least 20 characters describing the operational problem or builder focus.";
        }
        if (state.problemAndSolution.trim().length > 2000) {
          return "Keep your summary under 2,000 characters.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="waitlist-summary">
                {isIndividualRoute
                  ? "Your technical/domain focus & problems you want to build on *"
                  : "Industry bottleneck, proposed AI automation & measurable impact *"}
              </Label>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {state.problemAndSolution.trim().length} / 2,000
              </span>
            </div>
            <Textarea
              id="waitlist-summary"
              rows={4}
              placeholder={
                isIndividualRoute
                  ? "Share systems you have built, industry domains you know, and the type of AI-enabled operational venture you want to join…"
                  : "Describe the existing industry workflow, quantifiable cost/delay/error inefficiency, and how your AI-enabled solution automates or improves execution…"
              }
              value={state.problemAndSolution}
              onChange={(e) => patch({ problemAndSolution: e.target.value })}
              className="rounded-2xl resize-none"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="waitlist-link">
              Product link, portfolio, GitHub, or LinkedIn (optional)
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
              <Label>Most important package components (choose up to 4)</Label>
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
                    onClick={() => toggleArrayField("resourcePriorities", item, 4)}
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
      eyebrow: "Step 4 · Confirm Free Waitlist Entry",
      title: "Review & acknowledge programme terms",
      subtitle:
        "Verify your route, capabilities, and transparent fee/matching rules before submitting.",
      isReview: true,
      validate: () => {
        if (!state.acknowledgedTerms) {
          return "Please confirm the DOT BUILD 2027 waitlist, fee, and matching terms.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-5">
          <FlowReviewCard
            rows={[
              { label: "Entry Route", value: `${routeMeta.code} · ${routeMeta.label}` },
              { label: "Builder", value: `${state.fullName.trim()} (${roleLabel} · ${expLabel})` },
              { label: "Email", value: state.email.trim(), mono: true },
              {
                label: "Location & Commitment",
                value: `${[state.city.trim(), state.country.trim()].filter(Boolean).join(", ")} · ~${state.weeklyAvailabilityHours} hrs/wk`,
              },
              {
                label: "Core Skills",
                value: state.skills.length > 0 ? state.skills.join(" · ") : "Specified in profile",
              },
              {
                label: isIndividualRoute ? "Matching Pool" : "Venture & Stage",
                value: isIndividualRoute
                  ? `Contributor matching pool (${state.industry})`
                  : `${state.ventureName.trim() || "Venture in formation"} · ${state.industry} (${stageLabel})`,
              },
            ]}
            notice="Waitlist registration is 100% free. The $100,000 figure is the stated Builder Development Package value — never a fee."
          />

          <label className="flex cursor-pointer items-start gap-3 rounded-[18px] border border-border bg-surface-elevated/50 p-4 text-xs leading-relaxed text-foreground transition-colors hover:border-primary/40">
            <input
              type="checkbox"
              checked={Boolean(state.acknowledgedTerms)}
              onChange={(e) => patch({ acknowledgedTerms: e.target.checked })}
              className="mt-0.5 size-4 shrink-0 rounded border-border accent-primary"
            />
            <span>
              I understand that joining the <strong>DOT BUILD 2027</strong> waitlist is free and
              does not guarantee admission; the <strong>$100,000</strong> package represents stated
              development value (not a participation fee); official{" "}
              <strong>existing venture applications</strong> carry a{" "}
              <strong>$200 (₦300,000 in Nigeria) fee per venture</strong> once invited (while
              individual builders entering contributor matching are not charged this fee); team
              matching requires mutual consent and does not automatically grant founder status or
              equity; and seed investment is selective rather than an automatic admission
              entitlement.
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
          entryRoute: state.entryRoute,
          fullName: state.fullName,
          email: state.email,
          phoneOrWhatsapp: state.phoneOrWhatsapp,
          country: state.country,
          city: state.city,
          builderRole: state.builderRole,
          experienceLevel: state.experienceLevel,
          weeklyAvailabilityHours: state.weeklyAvailabilityHours,
          skills: state.skills,
          ventureName: state.ventureName,
          teamSize: isIndividualRoute ? undefined : state.teamSize,
          teamRolesSummary: isIndividualRoute ? undefined : state.teamRolesSummary,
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
        entryRoute: res.entryRoute,
      });
      clear();
      toast.success(
        res.alreadyRegistered
          ? "Your DOT BUILD 2027 waitlist record has been updated."
          : "You're registered on the DOT BUILD 2027 waitlist!",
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
      <div className="mx-auto max-w-2xl rounded-[32px] border border-white/12 bg-bento-dark p-7 text-bento-dark-fg shadow-[0_24px_56px_-24px_rgba(0,0,0,0.65)] sm:p-10">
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
            Registered for DOT BUILD 2027 preliminary evaluation.
          </h3>

          <p className="mx-auto max-w-lg text-sm leading-relaxed text-white/75">
            {submitResult.entryRoute === "individual_builder"
              ? "Your individual builder profile is queued for preliminary review and contributor team matching (no venture application fee applies to join the matching pool)."
              : "Your existing venture team entry is queued for preliminary assessment. Invited ventures will proceed to the official application stage."}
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
              {copied ? (
                <Check className="size-3.5 text-bento-volt" />
              ) : (
                <Copy className="size-3.5" />
              )}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <DotCapsuleButton to="/dot-build-programme" variant="volt" size="md" showArrow>
              Open DOT BUILD 2027 workspace
            </DotCapsuleButton>
            <button
              type="button"
              onClick={() => setSubmitResult(null)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white/70 transition-colors hover:text-white"
            >
              <Sparkles className="size-3.5" />
              <span>Register another entry</span>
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
      submitLabel="Submit Free Waitlist Application"
      draftSavedAt={savedAt}
      onResetDraft={clear}
    />
  );
}
