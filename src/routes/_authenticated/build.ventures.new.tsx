import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AFRICAN_COUNTRIES, INDUSTRIES, VENTURE_STAGES, type VentureStage } from "@/lib/constants";
import { createVentureDraftSchema, slugifyVentureName } from "@/lib/ventures";
import { createVentureDraftFn } from "@/lib/ventures.functions";
import { PageHeader } from "@/components/dot/DotPrimitives";

export const Route = createFileRoute("/_authenticated/build/ventures/new")({
  head: () => ({
    meta: [{ title: "Create Venture Draft — DOT" }],
  }),
  component: NewVentureDraftPage,
});

function NewVentureDraftPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const createDraft = useServerFn(createVentureDraftFn);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [tagline, setTagline] = useState("");
  const [sector, setSector] = useState<string>("Fintech");
  const [stage, setStage] = useState<VentureStage>("Idea");
  const [country, setCountry] = useState<string>("Nigeria");
  const [city, setCity] = useState("");
  const [businessModel, setBusinessModel] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) {
      setSlug(slugifyVentureName(value));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const parsed = createVentureDraftSchema.safeParse({
      name,
      slug: slug || slugifyVentureName(name),
      sector,
      stage,
      country: country || null,
      city: city || null,
      tagline: tagline || null,
      description: description || null,
      business_model: businessModel || null,
      website_url: websiteUrl || null,
      logo_url: logoUrl || null,
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the venture details and try again.");
      return;
    }

    setSaving(true);
    try {
      const res = await createDraft({ data: parsed.data });
      await qc.invalidateQueries({ queryKey: ["my-ventures"] });
      toast.success("Venture draft saved.");
      navigate({ to: "/build/ventures/$id", params: { id: res.ventureId } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create venture draft");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          to="/build"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Back to Build
        </Link>
      </div>

      <PageHeader
        eyebrow="New Venture"
        title="Create a venture draft"
        description="Drafts stay private to you and authorized team members until you submit for review and publish."
      />

      <form
        onSubmit={handleSubmit}
        className="mt-6 max-w-3xl space-y-6 rounded-[20px] border border-border bg-card p-5 sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="venture-name">Venture name</Label>
            <Input
              id="venture-name"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Kora Logistics"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venture-slug">Public slug</Label>
            <Input
              id="venture-slug"
              required
              minLength={2}
              maxLength={80}
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
              }}
              placeholder="kora-logistics"
              className="font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="venture-tagline">One-line summary</Label>
          <Input
            id="venture-tagline"
            maxLength={180}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Concise summary of what your venture builds and for whom"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="venture-sector">Sector</Label>
            <Select value={sector} onValueChange={setSector}>
              <SelectTrigger id="venture-sector">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INDUSTRIES.map((i) => (
                  <SelectItem key={i} value={i}>
                    {i}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venture-stage">Stage</Label>
            <Select value={stage} onValueChange={(v) => setStage(v as VentureStage)}>
              <SelectTrigger id="venture-stage">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VENTURE_STAGES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venture-country">Country</Label>
            <Select value={country} onValueChange={setCountry}>
              <SelectTrigger id="venture-country">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AFRICAN_COUNTRIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venture-city">City</Label>
            <Input
              id="venture-city"
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Lagos"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="venture-description">Description</Label>
          <Textarea
            id="venture-description"
            rows={4}
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the problem, product, customers, and current execution focus. At least 20 characters are required before submitting for review."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="venture-model">Business model</Label>
          <Textarea
            id="venture-model"
            rows={2}
            maxLength={1000}
            value={businessModel}
            onChange={(e) => setBusinessModel(e.target.value)}
            placeholder="How the venture generates revenue and delivers value"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="venture-website">Website (HTTPS, optional)</Label>
            <Input
              id="venture-website"
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://example.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="venture-logo">Logo URL (HTTPS, optional)</Label>
            <Input
              id="venture-logo"
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
          <Button type="button" variant="outline" asChild>
            <Link to="/build">Cancel</Link>
          </Button>
          <Button type="submit" variant="default" className="h-11 px-6" disabled={saving}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" strokeWidth={1.75} />
            )}
            Save draft
          </Button>
        </div>
      </form>
    </AppShell>
  );
}
