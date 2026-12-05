import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  Coins,
  Cpu,
  Globe,
  Layers,
  Rocket,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AFRICAN_COUNTRIES,
  INDUSTRIES,
  VENTURE_STAGES,
  type VentureStage,
} from "@/lib/constants";
import { createVentureDraftSchema, slugifyVentureName } from "@/lib/ventures";
import { createVentureDraftFn } from "@/lib/ventures.functions";
import {
  FlowReviewCard,
  FlowSearchSelect,
  FlowSelectionCards,
  ProgressiveFlow,
  useProgressiveDraft,
  type ProgressiveStepConfig,
  type SelectionOption,
} from "@/components/dot/ProgressiveFlow";

export const Route = createFileRoute("/_authenticated/build/ventures/new")({
  head: () => ({
    meta: [{ title: "Create Venture — Progressive Flow — DOT" }],
  }),
  component: NewVentureDraftPage,
});

const INITIAL_DRAFT = {
  name: "",
  slug: "",
  slugEdited: false,
  tagline: "",
  sector: "Fintech",
  country: "Nigeria",
  city: "",
  problem: "",
  solution: "",
  modelArchetype: "saas",
  businessModel: "",
  stage: "Idea" as VentureStage,
  teamSummary: "",
  websiteUrl: "",
  logoUrl: "",
};

const MODEL_ARCHETYPES: SelectionOption<string>[] = [
  { value: "saas", label: "SaaS / Subscription", description: "Recurring software or platform fees.", icon: Cpu },
  { value: "marketplace", label: "Marketplace / Transaction", description: "Take-rate or commission per transaction.", icon: Coins },
  { value: "enterprise", label: "B2B Enterprise", description: "Contracted institutional or SME delivery.", icon: Building2 },
  { value: "infrastructure", label: "Infrastructure / Hardware", description: "Asset-backed energy, logistics, or physical rails.", icon: Layers },
  { value: "consumer", label: "Direct-to-Consumer", description: "Retail, commerce, or consumer services.", icon: Globe },
  { value: "custom", label: "Hybrid / Other", description: "Custom revenue mechanics.", icon: Sparkles },
];

const STAGE_OPTIONS: SelectionOption<VentureStage>[] = VENTURE_STAGES.map((s) => ({
  value: s,
  label: s,
  description:
    s === "Idea"
      ? "Problem validated, structuring founding team & initial architecture."
      : s === "Prototype"
        ? "Clickable demo, hardware rig, or technical proof-of-concept under test."
        : s === "MVP"
          ? "Working product or early pilot live with initial users."
          : s === "Early Traction"
            ? "Active customers and measurable early revenue."
            : s === "Growth"
              ? "Repeatable acquisition and expanding market footprint."
              : "Multi-market scale and institutional readiness.",
  icon: s === "Idea" ? Sparkles : s === "Prototype" || s === "MVP" ? Rocket : TrendingUp,
}));

function NewVentureDraftPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const createDraft = useServerFn(createVentureDraftFn);
  const [saving, setSaving] = useState(false);

  const { state, patch, clear, savedAt } = useProgressiveDraft(
    "dot-progressive-venture-draft-v1",
    INITIAL_DRAFT,
  );

  function handleNameChange(value: string) {
    patch({
      name: value,
      ...(state.slugEdited ? {} : { slug: slugifyVentureName(value) }),
    });
  }

  const composedDescription = useMemo(() => {
    const parts: string[] = [];
    if (state.problem.trim()) parts.push(`Problem: ${state.problem.trim()}`);
    if (state.solution.trim()) parts.push(`Solution: ${state.solution.trim()}`);
    if (state.teamSummary.trim()) parts.push(`Team: ${state.teamSummary.trim()}`);
    return parts.join("\n\n");
  }, [state.problem, state.solution, state.teamSummary]);

  const composedModel = useMemo(() => {
    const archetypeLabel =
      MODEL_ARCHETYPES.find((m) => m.value === state.modelArchetype)?.label ?? "";
    const detail = state.businessModel.trim();
    if (archetypeLabel && detail) return `${archetypeLabel} — ${detail}`;
    return detail || archetypeLabel;
  }, [state.modelArchetype, state.businessModel]);

  async function handleSubmit() {
    const parsed = createVentureDraftSchema.safeParse({
      name: state.name,
      slug: state.slug || slugifyVentureName(state.name),
      sector: state.sector,
      stage: state.stage,
      country: state.country || null,
      city: state.city || null,
      tagline: state.tagline || null,
      description: composedDescription || null,
      business_model: composedModel || null,
      website_url: state.websiteUrl || null,
      logo_url: state.logoUrl || null,
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your venture details and try again.");
      return;
    }

    setSaving(true);
    try {
      const res = await createDraft({ data: parsed.data });
      clear();
      await qc.invalidateQueries({ queryKey: ["my-ventures"] });
      toast.success("Venture draft created. You can now add milestones, metrics, and documents.");
      navigate({ to: "/build/ventures/$id", params: { id: res.ventureId } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create venture draft");
    } finally {
      setSaving(false);
    }
  }

  const steps: ProgressiveStepConfig[] = [
    {
      id: "identity",
      eyebrow: "Venture Identity",
      title: "What are you building?",
      subtitle: "Drafts remain completely private to you and your team until you choose to submit for review.",
      validate: () => {
        if (state.name.trim().length < 2) return "Enter a venture name (at least 2 characters).";
        if ((state.slug || slugifyVentureName(state.name)).length < 2) {
          return "Enter a valid public slug (letters, numbers, hyphens).";
        }
        return null;
      },
      render: () => (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-name">Venture name</Label>
            <Input
              id="pf-v-name"
              autoFocus
              value={state.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Kora Grid"
              className="h-12 rounded-xl text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-slug">Public profile URL</Label>
            <div className="flex items-center rounded-xl border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
              <span className="font-mono text-xs text-muted-foreground">/venture/</span>
              <input
                id="pf-v-slug"
                value={state.slug}
                onChange={(e) =>
                  patch({
                    slugEdited: true,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                  })
                }
                placeholder="kora-grid"
                className="h-11 flex-1 bg-transparent px-1 font-mono text-sm text-foreground focus:outline-none"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-tagline">One-line summary</Label>
            <Input
              id="pf-v-tagline"
              maxLength={180}
              value={state.tagline}
              onChange={(e) => patch({ tagline: e.target.value })}
              placeholder="Modular solar microgrids powering agro-processing hubs across West Africa"
              className="h-11 rounded-xl"
            />
          </div>
        </div>
      ),
    },
    {
      id: "market",
      eyebrow: "Industry & Location",
      title: "Where do you operate?",
      subtitle: "Pick your primary sector and headquarters so investors and partners can discover your venture accurately.",
      validate: () => (!state.sector ? "Select a primary sector." : null),
      render: () => (
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Primary sector</Label>
            <FlowSearchSelect
              options={INDUSTRIES}
              value={state.sector}
              onChange={(sector) => patch({ sector })}
              placeholder="Search sectors…"
              maxInitial={11}
            />
          </div>
          <div className="space-y-2">
            <Label>Primary country</Label>
            <FlowSearchSelect
              options={AFRICAN_COUNTRIES}
              value={state.country}
              onChange={(country) => patch({ country })}
              placeholder="Search African countries…"
              maxInitial={10}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-city">City (optional)</Label>
            <Input
              id="pf-v-city"
              value={state.city}
              onChange={(e) => patch({ city: e.target.value })}
              placeholder="e.g. Lagos, Nairobi, Accra, Kigali"
              className="h-11 rounded-xl"
            />
          </div>
        </div>
      ),
    },
    {
      id: "narrative",
      eyebrow: "Problem & Solution",
      title: "What problem are you solving?",
      subtitle: "Clear, factual statements perform best during DOT review and investor discovery.",
      validate: () => {
        if (composedDescription.trim().length < 20) {
          return "Provide at least 20 characters explaining the problem or solution.";
        }
        return null;
      },
      render: () => (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-problem">Core market problem</Label>
            <Textarea
              id="pf-v-problem"
              rows={3}
              value={state.problem}
              onChange={(e) => patch({ problem: e.target.value })}
              placeholder="Who faces this pain point today, and why do existing alternatives fall short?"
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-solution">Your product &amp; solution</Label>
            <Textarea
              id="pf-v-solution"
              rows={3}
              value={state.solution}
              onChange={(e) => patch({ solution: e.target.value })}
              placeholder="What have you built, and how does it measurably solve the problem?"
              className="rounded-xl"
            />
          </div>
        </div>
      ),
    },
    {
      id: "model",
      eyebrow: "Business Model",
      title: "How does the venture generate revenue?",
      subtitle: "Choose the closest revenue structure and add a short note on pricing or unit economics.",
      render: () => (
        <div className="space-y-4">
          <FlowSelectionCards
            options={MODEL_ARCHETYPES}
            value={state.modelArchetype}
            onChange={(modelArchetype) => patch({ modelArchetype })}
            columns={2}
          />
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-model">Revenue &amp; pricing note (optional)</Label>
            <Input
              id="pf-v-model"
              maxLength={400}
              value={state.businessModel}
              onChange={(e) => patch({ businessModel: e.target.value })}
              placeholder="e.g. Monthly per-kWh metered off-take + hardware leasing"
              className="h-11 rounded-xl"
            />
          </div>
        </div>
      ),
    },
    {
      id: "stage",
      eyebrow: "Stage & Team",
      title: "What stage are you at today?",
      subtitle: "Be candid — you can invite co-founders and log verified metrics inside your venture workspace right after creation.",
      render: () => (
        <div className="space-y-4">
          <FlowSelectionCards
            options={STAGE_OPTIONS}
            value={state.stage}
            onChange={(stage) => patch({ stage })}
            columns={2}
          />
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-team">Founding team snapshot (optional)</Label>
            <Input
              id="pf-v-team"
              maxLength={300}
              value={state.teamSummary}
              onChange={(e) => patch({ teamSummary: e.target.value })}
              placeholder="e.g. 2 technical co-founders + operations lead with 8 yrs energy experience"
              className="h-11 rounded-xl"
            />
          </div>
        </div>
      ),
    },
    {
      id: "evidence",
      eyebrow: "Brand & Links",
      title: "Add public links (optional)",
      subtitle: "Only HTTPS links are accepted. Pitch decks and supporting documents can be attached inside your dossier next.",
      validate: () => {
        for (const [label, url] of [
          ["Website URL", state.websiteUrl],
          ["Logo URL", state.logoUrl],
        ]) {
          if (url.trim() && !url.trim().startsWith("https://")) {
            return `${label} must start with https://`;
          }
        }
        return null;
      },
      render: () => (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-web">Website URL (HTTPS)</Label>
            <Input
              id="pf-v-web"
              type="url"
              value={state.websiteUrl}
              onChange={(e) => patch({ websiteUrl: e.target.value })}
              placeholder="https://yourventure.com"
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-v-logo">Logo URL (HTTPS)</Label>
            <Input
              id="pf-v-logo"
              type="url"
              value={state.logoUrl}
              onChange={(e) => patch({ logoUrl: e.target.value })}
              placeholder="https://yourventure.com/logo.png"
              className="h-11 rounded-xl"
            />
          </div>
        </div>
      ),
    },
    {
      id: "review",
      eyebrow: "Final Review",
      title: "Review your venture draft",
      subtitle: "Confirm your details below. Creating a draft keeps your record private until you explicitly submit it for DOT review.",
      isReview: true,
      render: () => (
        <FlowReviewCard
          rows={[
            { label: "Venture name", value: state.name },
            { label: "Public slug", value: `/${state.slug || slugifyVentureName(state.name)}`, mono: true },
            { label: "Sector & Stage", value: `${state.sector} · ${state.stage}` },
            { label: "Location", value: [state.city, state.country].filter(Boolean).join(", ") },
            { label: "Summary", value: state.tagline || "Not provided" },
            { label: "Business model", value: composedModel || "Not provided" },
            { label: "Website", value: state.websiteUrl || "None attached" },
          ]}
          notice="Next inside your Venture Dossier: invite co-founders by DOT ID, record milestones, log traction metrics, upload pitch documents, and submit for DOT review when ready."
        />
      ),
    },
  ];

  return (
    <AppShell>
      <div className="py-2 sm:py-4">
        <ProgressiveFlow
          steps={steps}
          onSubmit={handleSubmit}
          submitting={saving}
          submitLabel="Create Private Venture Draft"
          draftSavedAt={savedAt}
          onResetDraft={clear}
          cancelSlot={
            <Link
              to="/build"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Build
            </Link>
          }
        />
      </div>
    </AppShell>
  );
}
