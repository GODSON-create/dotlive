import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Building2,
  Compass,
  FileCheck2,
  FolderKanban,
  Inbox,
  Landmark,
  Layers,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Plus,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AFRICAN_COUNTRIES, INDUSTRIES, VENTURE_STAGES, formatUsdCompact } from "@/lib/constants";
import {
  CATEGORY_DOSSIER_FIELDS,
  FINDR_ASSET_CATEGORIES,
  FINDR_ASSET_CATEGORY_META,
  FINDR_LISTING_INTENTS,
  FINDR_LISTING_INTENT_LABELS,
  VERIFICATION_STATUS_META,
  type FindrAssetCategory,
  type FindrListingIntent,
} from "@/lib/findr";
import {
  createAssetListingDraftFn,
  createFindrEnquiryFn,
  listFindrMarketplaceFn,
  listMyFindrAssetsFn,
  respondFindrEnquiryFn,
  submitAssetListingForReviewFn,
  toggleFindrWatchlistFn,
} from "@/lib/findr.functions";
import { useAuth } from "@/hooks/use-auth";
import {
  CardSkeleton,
  EmptyState,
  StatusIndicator,
} from "@/components/dot/DotPrimitives";
import {
  FlowReviewCard,
  FlowSearchSelect,
  FlowSelectionCards,
  ProgressiveFlow,
} from "@/components/dot/ProgressiveFlow";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/findr")({
  head: () => ({
    meta: [
      { title: "FINDR — Multi-Asset & Venture Discovery — BUILD" },
      {
        name: "description",
        content:
          "Discover DOT-reviewed ventures and structured asset listings (Real Estate, IP, Equipment, Infrastructure, Licences, Tokenized Assets) on FINDR.",
      },
    ],
  }),
  component: FindrPage,
});

type MarketplaceSegment = "all" | "ventures" | "assets" | "watchlist" | "my_assets" | "enquiries";

interface FindrEnquiryItem {
  id: string;
  sender_id: string;
  recipient_id: string;
  listing_type: "venture" | "asset";
  listing_id: string;
  listing_title: string;
  enquiry_type: string;
  message: string;
  status: string;
  response_note?: string | null;
  responded_at?: string | null;
  created_at: string;
}

interface MyFindrAssetItem extends FindrAssetItem {
  lifecycle_status: string;
  visibility_tier?: string | null;
  review_feedback?: string | null;
  updated_at?: string;
}

interface FindrVentureItem {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  tagline: string | null;
  sector: string;
  country: string | null;
  city: string | null;
  stage: string;
  business_model: string | null;
  published_at: string | null;
  owner_id: string;
}

interface FindrAssetItem {
  id: string;
  slug: string;
  title: string;
  asset_category: FindrAssetCategory;
  listing_intent: FindrListingIntent;
  summary: string;
  location_country: string | null;
  location_city: string | null;
  valuation_basis: string | null;
  asking_amount_usd: number | null;
  cover_image_url: string | null;
  dossier_payload: Record<string, string>;
  verification_status: "unverified" | "dossier_submitted" | "dot_reviewed" | "aurion_verified";
  aurion_asset_id: string | null;
  aurion_offering_id: string | null;
  owner_id: string;
}

function FindrPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [segment, setSegment] = useState<MarketplaceSegment>("all");
  const [queryText, setQueryText] = useState("");
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [selectedStage, setSelectedStage] = useState<string>("All");
  const [selectedAssetCat, setSelectedAssetCat] = useState<string>("All");

  // Asset detail modal & enquiry modal state
  const [inspectAsset, setInspectAsset] = useState<FindrAssetItem | null>(null);
  const [enquiryTarget, setEnquiryTarget] = useState<{
    listingType: "venture" | "asset";
    listingId: string;
    recipientId: string;
    listingTitle: string;
  } | null>(null);
  const [enquiryType, setEnquiryType] = useState<
    "investment" | "partnership" | "dossier_access" | "capital_partner" | "general"
  >("investment");
  const [enquiryMessage, setEnquiryMessage] = useState("");

  // Create Asset Listing & Category-Specific Dossier modal state (Parts 6B & 7)
  const [showListAssetModal, setShowListAssetModal] = useState(false);
  const [assetTitle, setAssetTitle] = useState("");
  const [assetCategory, setAssetCategory] = useState<FindrAssetCategory>("real_estate");
  const [assetIntent, setAssetIntent] = useState<FindrListingIntent>("investment");
  const [assetCountry, setAssetCountry] = useState("Nigeria");
  const [assetCity, setAssetCity] = useState("");
  const [assetValuationBasis, setAssetValuationBasis] = useState("");
  const [assetAskingUsd, setAssetAskingUsd] = useState("");
  const [assetSummary, setAssetSummary] = useState("");
  const [dossierFields, setDossierFields] = useState<Record<string, string>>({});

  const listMarketplace = useServerFn(listFindrMarketplaceFn);
  const listMyAssets = useServerFn(listMyFindrAssetsFn);
  const submitAssetForReview = useServerFn(submitAssetListingForReviewFn);
  const respondEnquiry = useServerFn(respondFindrEnquiryFn);
  const toggleWatchlist = useServerFn(toggleFindrWatchlistFn);
  const createEnquiry = useServerFn(createFindrEnquiryFn);
  const createAssetDraft = useServerFn(createAssetListingDraftFn);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ["findr-marketplace", user?.id],
    queryFn: () => listMarketplace(),
    enabled: !!user,
  });

  const myAssetsQuery = useQuery({
    queryKey: ["my-findr-assets", user?.id],
    queryFn: () => listMyAssets(),
    enabled: !!user,
  });

  const myAssets = useMemo(
    () => (myAssetsQuery.data?.assets ?? []) as unknown as MyFindrAssetItem[],
    [myAssetsQuery.data?.assets],
  );
  const enquiries = useMemo(
    () => (query.data?.enquiries ?? []) as unknown as FindrEnquiryItem[],
    [query.data?.enquiries],
  );
  const incomingEnquiries = useMemo(
    () => enquiries.filter((e) => e.recipient_id === user?.id),
    [enquiries, user?.id],
  );
  const sentEnquiries = useMemo(
    () => enquiries.filter((e) => e.sender_id === user?.id),
    [enquiries, user?.id],
  );

  const ventures = useMemo(
    () => (query.data?.ventures ?? []) as FindrVentureItem[],
    [query.data?.ventures],
  );
  const assets = useMemo(
    () => (query.data?.assets ?? []) as FindrAssetItem[],
    [query.data?.assets],
  );
  const watchlistEntries = useMemo(
    () =>
      (query.data?.watchlist ?? []) as Array<{
        id: string;
        listing_type: "venture" | "asset";
        listing_id: string;
      }>,
    [query.data?.watchlist],
  );

  const watchlistKeySet = useMemo(
    () => new Set(watchlistEntries.map((w) => `${w.listing_type}:${w.listing_id}`)),
    [watchlistEntries],
  );

  const watchlistMutation = useMutation({
    mutationFn: (payload: { listingType: "venture" | "asset"; listingId: string }) =>
      toggleWatchlist({ data: payload }),
    onSuccess: (res) => {
      toast.success(res.saved ? "Saved to your FINDR watchlist." : "Removed from watchlist.");
      void qc.invalidateQueries({ queryKey: ["findr-marketplace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not update watchlist"),
  });

  const enquiryMutation = useMutation({
    mutationFn: () => {
      if (!enquiryTarget) throw new Error("No listing selected");
      return createEnquiry({
        data: {
          ...enquiryTarget,
          enquiryType,
          message: enquiryMessage,
        },
      });
    },
    onSuccess: () => {
      toast.success("Enquiry recorded and delivered to the listing owner.");
      setEnquiryTarget(null);
      setEnquiryMessage("");
      void qc.invalidateQueries({ queryKey: ["findr-marketplace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not send enquiry"),
  });

  const createAssetMutation = useMutation({
    mutationFn: () =>
      createAssetDraft({
        data: {
          title: assetTitle,
          assetCategory,
          listingIntent: assetIntent,
          summary: assetSummary,
          locationCountry: assetCountry || null,
          locationCity: assetCity || null,
          valuationBasis: assetValuationBasis || null,
          askingAmountUsd: assetAskingUsd ? Number(assetAskingUsd) : null,
          dossierPayload: dossierFields,
        },
      }),
    onSuccess: () => {
      toast.success(
        "Asset dossier draft created. It will appear on FINDR once reviewed and published.",
      );
      setShowListAssetModal(false);
      setAssetTitle("");
      setAssetSummary("");
      setAssetCity("");
      setAssetValuationBasis("");
      setAssetAskingUsd("");
      setDossierFields({});
      void qc.invalidateQueries({ queryKey: ["findr-marketplace"] });
      void qc.invalidateQueries({ queryKey: ["my-findr-assets"] });
      setSegment("my_assets");
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not create asset dossier"),
  });

  const submitAssetMutation = useMutation({
    mutationFn: (assetId: string) => submitAssetForReview({ data: { assetId } }),
    onSuccess: () => {
      toast.success("Asset dossier submitted for DOT review.");
      void qc.invalidateQueries({ queryKey: ["my-findr-assets"] });
      void qc.invalidateQueries({ queryKey: ["findr-marketplace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not submit asset dossier"),
  });

  const respondEnquiryMutation = useMutation({
    mutationFn: (payload: {
      enquiryId: string;
      action: "respond" | "archive";
      responseNote?: string;
    }) => respondEnquiry({ data: payload }),
    onSuccess: (_res, vars) => {
      toast.success(
        vars.action === "respond" ? "Reply delivered to enquirer." : "Enquiry archived.",
      );
      if (vars.action === "respond") {
        setReplyDrafts((prev) => {
          const next = { ...prev };
          delete next[vars.enquiryId];
          return next;
        });
      }
      void qc.invalidateQueries({ queryKey: ["findr-marketplace"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not update enquiry"),
  });

  const q = queryText.trim().toLowerCase();

  const filteredVentures = useMemo(() => {
    return ventures.filter((v) => {
      if (segment === "assets") return false;
      if (segment === "watchlist" && !watchlistKeySet.has(`venture:${v.id}`)) return false;
      if (selectedSector !== "All" && v.sector !== selectedSector) return false;
      if (selectedStage !== "All" && v.stage !== selectedStage) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.sector.toLowerCase().includes(q) ||
        (v.tagline ?? "").toLowerCase().includes(q) ||
        (v.country ?? "").toLowerCase().includes(q)
      );
    });
  }, [ventures, segment, watchlistKeySet, selectedSector, selectedStage, q]);

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (segment === "ventures") return false;
      if (segment === "watchlist" && !watchlistKeySet.has(`asset:${a.id}`)) return false;
      if (selectedAssetCat !== "All" && a.asset_category !== selectedAssetCat) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        (a.location_country ?? "").toLowerCase().includes(q) ||
        FINDR_ASSET_CATEGORY_META[a.asset_category].label.toLowerCase().includes(q)
      );
    });
  }, [assets, segment, watchlistKeySet, selectedAssetCat, q]);

  const totalMatches = filteredVentures.length + filteredAssets.length;
  const activeDossierSchema = CATEGORY_DOSSIER_FIELDS[assetCategory];

  return (
    <AppShell>
      {/* Editorial Header + Action Strip (Images 2 & 4) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Compass className="size-3.5" strokeWidth={1.85} />
            FINDR Multi-Asset Discovery Marketplace
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Discover ventures &amp; institutional assets
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Explore reviewed DOT ventures alongside category-specific asset dossiers (Real Estate, IP, Equipment, Infrastructure, Licences, and Tokenized Assets).
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="h-10 rounded-full px-4"
            onClick={() => setShowListAssetModal(true)}
          >
            <Landmark className="size-4" strokeWidth={1.75} />
            List an asset
          </Button>
          <Button variant="default" className="h-10 rounded-full px-4" asChild>
            <Link to="/build/ventures/new">
              <Plus className="size-4" strokeWidth={1.8} />
              List a venture
            </Link>
          </Button>
        </div>
      </div>

      {/* Top-Level Category Pill Switcher & Search Bar (Image 2 Pattern) */}
      <div className="mt-6 space-y-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { value: "all", label: "All Opportunities", count: ventures.length + assets.length },
                { value: "ventures", label: "Venture Listings", count: ventures.length },
                { value: "assets", label: "Asset Listings", count: assets.length },
                { value: "watchlist", label: "Watchlist", count: watchlistEntries.length },
                { value: "my_assets", label: "My Assets", count: myAssets.length },
                { value: "enquiries", label: "Enquiries", count: enquiries.length },
              ] as const
            ).map((pill) => {
              const active = segment === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => setSegment(pill.value)}
                  className={cn(
                    "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all",
                    active
                      ? "border-hero-ink bg-hero-ink text-hero-ink-foreground dark:border-primary dark:bg-primary dark:text-primary-foreground shadow-xs"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span>{pill.label}</span>
                  <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[10px] tabular-nums dark:bg-black/20">
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
            />
            <Input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search ventures, assets, locations"
              className="h-10 rounded-full pl-10"
              aria-label="Search FINDR marketplace"
            />
          </div>
        </div>

        {/* Context-Aware Sub-Filters: All 11 Sectors + Stages OR All 7 Asset Categories */}
        {(segment === "all" || segment === "ventures") && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {["All", ...INDUSTRIES].map((sector) => {
                const active = selectedSector === sector;
                return (
                  <button
                    key={sector}
                    type="button"
                    onClick={() => setSelectedSector(sector)}
                    className={cn(
                      "h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary/15 text-primary font-semibold"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {sector}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {["All", ...VENTURE_STAGES].map((stage) => {
                const active = selectedStage === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setSelectedStage(stage)}
                    className={cn(
                      "h-7 shrink-0 rounded-full border px-3 text-[11px] font-medium transition-colors",
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {stage}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(segment === "all" || segment === "assets") && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedAssetCat("All")}
              className={cn(
                "h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors",
                selectedAssetCat === "All"
                  ? "border-gold bg-gold/15 text-gold font-semibold"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              All Asset Classes
            </button>
            {FINDR_ASSET_CATEGORIES.map((cat) => {
              const active = selectedAssetCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedAssetCat(cat)}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors",
                    active
                      ? "border-gold bg-gold/15 text-gold font-semibold"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {FINDR_ASSET_CATEGORY_META[cat].shortLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Explicit Discovery vs Verification vs Formal Offering Disclosure */}
      <div className="mt-5 flex items-start gap-2.5 rounded-[16px] border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.8} />
        <span>
          <strong className="text-foreground">Discovery ≠ Approved Investment Offering:</strong>{" "}
          A published FINDR listing reflects DOT profile review only. Legal verification, investor KYC eligibility, formal investment offerings, and settlement are governed exclusively by AURION.
        </span>
      </div>

      {/* MARKETPLACE RESULTS */}
      <div className="mt-6 space-y-8">
        {segment === "my_assets" ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FolderKanban className="size-4 text-gold" />
                <h2 className="font-display text-lg font-bold text-foreground">
                  My Asset Dossiers ({myAssets.length})
                </h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setShowListAssetModal(true)}
              >
                <Plus className="size-3.5" />
                New asset dossier
              </Button>
            </div>

            {myAssetsQuery.isPending ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <CardSkeleton />
                <CardSkeleton />
              </div>
            ) : myAssets.length === 0 ? (
              <EmptyState
                icon={Landmark}
                title="No asset dossiers created yet"
                description="Create a structured dossier for titled land, real estate, IP, equipment, infrastructure, or licences, then submit it for DOT review."
                action={
                  <Button
                    className="rounded-full px-5"
                    onClick={() => setShowListAssetModal(true)}
                  >
                    Create asset dossier
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myAssets.map((a) => {
                  const catMeta = FINDR_ASSET_CATEGORY_META[a.asset_category];
                  const canSubmit = ["draft", "changes_requested"].includes(a.lifecycle_status);
                  const statusTone =
                    a.lifecycle_status === "published" || a.lifecycle_status === "approved"
                      ? "emerald"
                      : a.lifecycle_status === "rejected" || a.lifecycle_status === "suspended"
                        ? "destructive"
                        : "gold";
                  return (
                    <article
                      key={a.id}
                      className="flex flex-col justify-between gap-4 rounded-[24px] border border-border bg-card p-4 shadow-xs"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-gold">
                              {catMeta?.shortLabel ?? a.asset_category}
                            </p>
                            <h3 className="mt-0.5 truncate font-display text-base font-bold text-foreground">
                              {a.title}
                            </h3>
                            <p className="truncate text-xs text-muted-foreground">
                              {[a.location_city, a.location_country].filter(Boolean).join(", ") ||
                                "Location in dossier"}
                            </p>
                          </div>
                          <StatusIndicator
                            label={a.lifecycle_status.replace(/_/g, " ")}
                            tone={statusTone}
                          />
                        </div>

                        <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                          {a.summary}
                        </p>

                        {a.review_feedback && (
                          <div className="rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-foreground">
                            <span className="font-semibold">Reviewer note: </span>
                            {a.review_feedback}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-full px-3 text-xs"
                          onClick={() => setInspectAsset(a)}
                        >
                          View dossier
                        </Button>
                        {canSubmit && (
                          <Button
                            size="sm"
                            className="h-8 rounded-full px-3 text-xs"
                            disabled={submitAssetMutation.isPending}
                            onClick={() => submitAssetMutation.mutate(a.id)}
                          >
                            {submitAssetMutation.isPending ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Send className="size-3.5" />
                            )}
                            Submit for review
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : segment === "enquiries" ? (
          <section className="space-y-6">
            {query.isPending ? (
              <div className="grid gap-4 md:grid-cols-2">
                <CardSkeleton />
                <CardSkeleton />
              </div>
            ) : enquiries.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title="No FINDR enquiries yet"
                description="Structured enquiries you send to venture or asset owners — and enquiries received on your listings — appear here."
                action={
                  <Button
                    variant="outline"
                    className="rounded-full px-5"
                    onClick={() => setSegment("all")}
                  >
                    Browse listings
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Incoming Enquiries */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-foreground">
                      Incoming Enquiries ({incomingEnquiries.length})
                    </h2>
                    <span className="text-xs text-muted-foreground">On your listings</span>
                  </div>
                  {incomingEnquiries.length === 0 ? (
                    <div className="rounded-[20px] border border-border bg-card p-5 text-xs text-muted-foreground">
                      No incoming enquiries on your ventures or assets yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {incomingEnquiries.map((enq) => {
                        const draft = replyDrafts[enq.id] ?? "";
                        const isArchived = enq.status === "archived";
                        return (
                          <div
                            key={enq.id}
                            className="space-y-3 rounded-[20px] border border-border bg-card p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-display text-sm font-semibold text-foreground">
                                  {enq.listing_title}
                                </p>
                                <p className="text-[11px] capitalize text-muted-foreground">
                                  {enq.listing_type} · {enq.enquiry_type.replace(/_/g, " ")} ·{" "}
                                  {new Date(enq.created_at).toLocaleDateString()}
                                </p>
                              </div>
                              <StatusIndicator
                                label={enq.status.replace(/_/g, " ")}
                                tone={
                                  enq.status === "responded"
                                    ? "emerald"
                                    : enq.status === "archived"
                                      ? "neutral"
                                      : "gold"
                                }
                              />
                            </div>
                            <p className="whitespace-pre-line rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
                              {enq.message}
                            </p>
                            {enq.response_note && (
                              <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs">
                                <p className="font-semibold text-primary">Your reply</p>
                                <p className="mt-1 whitespace-pre-line text-foreground">
                                  {enq.response_note}
                                </p>
                              </div>
                            )}
                            {!isArchived && (
                              <div className="space-y-2 border-t border-border pt-3">
                                <Textarea
                                  rows={2}
                                  value={draft}
                                  onChange={(e) =>
                                    setReplyDrafts((prev) => ({
                                      ...prev,
                                      [enq.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Write a structured reply (next steps, call link, or dossier access notes)..."
                                  className="rounded-xl text-xs"
                                />
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 rounded-full text-xs text-muted-foreground"
                                    disabled={respondEnquiryMutation.isPending}
                                    onClick={() =>
                                      respondEnquiryMutation.mutate({
                                        enquiryId: enq.id,
                                        action: "archive",
                                      })
                                    }
                                  >
                                    <Archive className="size-3.5" />
                                    Archive
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="h-8 rounded-full text-xs"
                                    disabled={
                                      respondEnquiryMutation.isPending || draft.trim().length < 5
                                    }
                                    onClick={() =>
                                      respondEnquiryMutation.mutate({
                                        enquiryId: enq.id,
                                        action: "respond",
                                        responseNote: draft,
                                      })
                                    }
                                  >
                                    <Send className="size-3.5" />
                                    {enq.response_note ? "Update reply" : "Send reply"}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Sent Enquiries */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-foreground">
                      Sent Enquiries ({sentEnquiries.length})
                    </h2>
                    <span className="text-xs text-muted-foreground">Submitted by you</span>
                  </div>
                  {sentEnquiries.length === 0 ? (
                    <div className="rounded-[20px] border border-border bg-card p-5 text-xs text-muted-foreground">
                      You have not sent any FINDR enquiries yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {sentEnquiries.map((enq) => (
                        <div
                          key={enq.id}
                          className="space-y-3 rounded-[20px] border border-border bg-card p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-semibold text-foreground">
                                {enq.listing_title}
                              </p>
                              <p className="text-[11px] capitalize text-muted-foreground">
                                {enq.listing_type} · {enq.enquiry_type.replace(/_/g, " ")} ·{" "}
                                {new Date(enq.created_at).toLocaleDateString()}
                              </p>
                            </div>
                            <StatusIndicator
                              label={enq.status.replace(/_/g, " ")}
                              tone={
                                enq.status === "responded"
                                  ? "emerald"
                                  : enq.status === "archived"
                                    ? "neutral"
                                    : "gold"
                              }
                            />
                          </div>
                          <p className="whitespace-pre-line rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
                            {enq.message}
                          </p>
                          {enq.response_note ? (
                            <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs">
                              <p className="font-semibold text-primary">Listing owner reply</p>
                              <p className="mt-1 whitespace-pre-line text-foreground">
                                {enq.response_note}
                              </p>
                            </div>
                          ) : (
                            <p className="text-[11px] text-muted-foreground">
                              Awaiting response from the listing owner.
                            </p>
                          )}
                          {enq.status !== "archived" && (
                            <div className="flex justify-end">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 rounded-full text-xs text-muted-foreground"
                                disabled={respondEnquiryMutation.isPending}
                                onClick={() =>
                                  respondEnquiryMutation.mutate({
                                    enquiryId: enq.id,
                                    action: "archive",
                                  })
                                }
                              >
                                <Archive className="size-3.5" />
                                Archive
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        ) : query.isPending ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : totalMatches === 0 ? (
          <EmptyState
            icon={Compass}
            title={
              segment === "watchlist"
                ? "Your FINDR watchlist is empty"
                : "No published listings match these filters"
            }
            description={
              segment === "assets"
                ? "Submit a structured asset dossier (Land & Real Estate, IP, Equipment, Infrastructure, Licences, or Tokenized Assets) to list eligible assets on FINDR."
                : "Approved ventures and verified asset dossiers appear here once published from Build or the Asset Dossier studio."
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="default" className="rounded-full px-5" asChild>
                  <Link to="/build/ventures/new">Create venture draft</Link>
                </Button>
                <Button
                  variant="outline"
                  className="rounded-full px-5"
                  onClick={() => setShowListAssetModal(true)}
                >
                  Create asset dossier
                </Button>
              </div>
            }
          />
        ) : (
          <>
            {/* SECTION A: VENTURE LISTINGS (Image 2 & 4 Showcase Cards) */}
            {filteredVentures.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="size-4 text-primary" />
                    <h2 className="font-display text-lg font-bold text-foreground">
                      Venture Listings ({filteredVentures.length})
                    </h2>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    From canonical DOT Venture Registry
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredVentures.map((v) => {
                    const isSaved = watchlistKeySet.has(`venture:${v.id}`);
                    return (
                      <article
                        key={v.id}
                        className="group flex flex-col justify-between gap-4 rounded-[28px] border border-border bg-card p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                      >
                        <div className="space-y-3">
                          {/* Top Identity Row (Image 2) */}
                          <div className="flex items-start justify-between gap-2.5 px-1 pt-1">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {v.logo_url ? (
                                <img
                                  src={v.logo_url}
                                  alt={v.name}
                                  className="size-10 shrink-0 rounded-full border border-border object-cover"
                                />
                              ) : (
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-hero-ink font-display text-xs font-bold text-hero-ink-foreground">
                                  {v.name.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <h3 className="truncate font-display text-base font-bold text-foreground">
                                  {v.name}
                                </h3>
                                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                                  <MapPin className="size-3 shrink-0" />
                                  {[v.city, v.country].filter(Boolean).join(", ") || "Africa"}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={isSaved ? "Remove from watchlist" : "Save to watchlist"}
                              onClick={() =>
                                watchlistMutation.mutate({
                                  listingType: "venture",
                                  listingId: v.id,
                                })
                              }
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors",
                                isSaved
                                  ? "border-primary bg-primary/15 text-primary"
                                  : "border-border bg-surface-elevated/60 text-muted-foreground hover:text-foreground",
                              )}
                            >
                              <Bookmark
                                className="size-4"
                                fill={isSaved ? "currentColor" : "none"}
                              />
                            </button>
                          </div>

                          {/* Spec Chips (Image 2 metadata pills) */}
                          <div className="flex flex-wrap gap-1.5 px-1">
                            <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground">
                              {v.sector}
                            </span>
                            <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground">
                              {v.stage}
                            </span>
                            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                              DOT Reviewed
                            </span>
                          </div>

                          {/* Nested Inner Frame (Rule #14 + Image 2 bottom frame) */}
                          <div className="relative overflow-hidden rounded-[18px] border border-border/80 bg-hero-ink p-4 text-hero-ink-foreground">
                            <p className="line-clamp-3 text-xs leading-relaxed text-hero-ink-muted">
                              {v.tagline || "Reviewed DOT venture dossier ready for qualified discovery."}
                            </p>
                            <div className="mt-4 flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] text-hero-ink-muted">
                                /{v.slug}
                              </span>
                              <Link
                                to="/venture/$slug"
                                params={{ slug: v.slug }}
                                className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3.5 py-1.5 text-xs font-bold text-gold-foreground shadow-xs transition-transform hover:scale-[1.03]"
                              >
                                Details
                                <ArrowRight className="size-3.5" strokeWidth={2.2} />
                              </Link>
                            </div>
                          </div>
                        </div>

                        {/* Bottom Utility Action Row */}
                        <div className="flex items-center justify-between gap-2 px-1">
                          <StatusIndicator label="Venture Listing" tone="emerald" />
                          {v.owner_id !== user?.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
                              onClick={() =>
                                setEnquiryTarget({
                                  listingType: "venture",
                                  listingId: v.id,
                                  recipientId: v.owner_id,
                                  listingTitle: v.name,
                                })
                              }
                            >
                              <MessageSquarePlus className="size-3.5" />
                              Enquire
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* SECTION B: ASSET LISTINGS (Real Estate, IP, Equipment, Infrastructure, Licences, Tokenized) */}
            {filteredAssets.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Landmark className="size-4 text-gold" />
                    <h2 className="font-display text-lg font-bold text-foreground">
                      Asset Listings ({filteredAssets.length})
                    </h2>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Category-specific dossiers · AURION verification ready
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredAssets.map((a) => {
                    const catMeta = FINDR_ASSET_CATEGORY_META[a.asset_category];
                    const verMeta = VERIFICATION_STATUS_META[a.verification_status];
                    const isSaved = watchlistKeySet.has(`asset:${a.id}`);
                    return (
                      <article
                        key={a.id}
                        className="group flex flex-col justify-between gap-4 rounded-[28px] border border-border bg-card p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/45 hover:shadow-md"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2.5 px-1 pt-1">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                                <Building2 className="size-5" strokeWidth={1.75} />
                              </span>
                              <div className="min-w-0">
                                <h3 className="truncate font-display text-base font-bold text-foreground">
                                  {a.title}
                                </h3>
                                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                                  <MapPin className="size-3 shrink-0" />
                                  {[a.location_city, a.location_country].filter(Boolean).join(", ") ||
                                    catMeta.label}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={isSaved ? "Remove from watchlist" : "Save to watchlist"}
                              onClick={() =>
                                watchlistMutation.mutate({
                                  listingType: "asset",
                                  listingId: a.id,
                                })
                              }
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors",
                                isSaved
                                  ? "border-gold bg-gold/15 text-gold"
                                  : "border-border bg-surface-elevated/60 text-muted-foreground hover:text-foreground",
                              )}
                            >
                              <Bookmark
                                className="size-4"
                                fill={isSaved ? "currentColor" : "none"}
                              />
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-1.5 px-1">
                            <span className="rounded-full bg-gold/12 px-2.5 py-1 text-[11px] font-semibold text-gold">
                              {catMeta.shortLabel}
                            </span>
                            <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground">
                              {FINDR_LISTING_INTENT_LABELS[a.listing_intent]}
                            </span>
                            {a.asking_amount_usd != null && (
                              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-mono font-semibold text-foreground tabular-nums">
                                {formatUsdCompact(a.asking_amount_usd)}
                              </span>
                            )}
                          </div>

                          <div className="rounded-[18px] border border-border/80 bg-surface-elevated/60 p-4">
                            <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                              {a.summary}
                            </p>
                            <div className="mt-4 flex items-center justify-between gap-2">
                              <StatusIndicator label={verMeta.label} tone={verMeta.tone} />
                              <button
                                type="button"
                                onClick={() => setInspectAsset(a)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-hero-ink px-3.5 py-1.5 text-xs font-semibold text-hero-ink-foreground transition-transform hover:scale-[1.03] dark:bg-primary dark:text-primary-foreground"
                              >
                                Dossier
                                <ArrowUpRight className="size-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-1">
                          <span className="text-[11px] text-muted-foreground">
                            {a.aurion_asset_id ? `AURION #${a.aurion_asset_id}` : "Discovery Dossier"}
                          </span>
                          {a.owner_id !== user?.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
                              onClick={() =>
                                setEnquiryTarget({
                                  listingType: "asset",
                                  listingId: a.id,
                                  recipientId: a.owner_id,
                                  listingTitle: a.title,
                                })
                              }
                            >
                              <MessageSquarePlus className="size-3.5" />
                              Enquire
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* ASSET DOSSIER DETAIL DIALOG (Part 7 Category-Specific Evidence Viewer) */}
      <Dialog open={inspectAsset !== null} onOpenChange={(o) => !o && setInspectAsset(null)}>
        <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto rounded-[24px]">
          {inspectAsset && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-semibold text-gold">
                    {FINDR_ASSET_CATEGORY_META[inspectAsset.asset_category].label}
                  </span>
                  <StatusIndicator
                    label={VERIFICATION_STATUS_META[inspectAsset.verification_status].label}
                    tone={VERIFICATION_STATUS_META[inspectAsset.verification_status].tone}
                  />
                </div>
                <DialogTitle className="pt-1 font-display text-xl font-bold">
                  {inspectAsset.title}
                </DialogTitle>
                <DialogDescription>
                  {[inspectAsset.location_city, inspectAsset.location_country]
                    .filter(Boolean)
                    .join(", ") || "Location disclosed in dossier"}
                  {inspectAsset.asking_amount_usd != null
                    ? ` · Indicative figure: ${formatUsdCompact(inspectAsset.asking_amount_usd)}`
                    : ""}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <p className="text-muted-foreground">{inspectAsset.summary}</p>

                <div className="rounded-[18px] border border-border bg-surface-elevated/50 p-4 space-y-2.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <FileCheck2 className="size-4 text-primary" />
                    Category-Specific Dossier Record
                  </p>
                  <div className="divide-y divide-border/70 text-xs">
                    {CATEGORY_DOSSIER_FIELDS[inspectAsset.asset_category].map((field) => (
                      <div
                        key={field.key}
                        className="flex items-start justify-between gap-4 py-2"
                      >
                        <span className="text-muted-foreground">{field.label}</span>
                        <span className="text-right font-medium text-foreground">
                          {inspectAsset.dossier_payload?.[field.key] || "Not provided"}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-start justify-between gap-4 py-2">
                      <span className="text-muted-foreground">AURION Registry Ref</span>
                      <span className="font-mono text-right text-foreground">
                        {inspectAsset.aurion_asset_id || "Awaiting AURION verification"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <DialogFooter className="gap-2">
                {inspectAsset.owner_id !== user?.id && (
                  <Button
                    className="rounded-full"
                    onClick={() => {
                      const target = inspectAsset;
                      setInspectAsset(null);
                      setEnquiryTarget({
                        listingType: "asset",
                        listingId: target.id,
                        recipientId: target.owner_id,
                        listingTitle: target.title,
                      });
                    }}
                  >
                    <MessageSquarePlus className="size-4" />
                    Send structured enquiry
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setInspectAsset(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* CREATE ASSET LISTING & CATEGORY-SPECIFIC DOSSIER — PROGRESSIVE CREATION FLOW (Parts C4, 6B & 7) */}
      <Dialog open={showListAssetModal} onOpenChange={setShowListAssetModal}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-[28px] p-4 sm:p-6">
          <DialogHeader className="sr-only">
            <DialogTitle>List an Eligible Asset &amp; Dossier</DialogTitle>
            <DialogDescription>Progressive 5-step asset dossier creation flow</DialogDescription>
          </DialogHeader>
          <ProgressiveFlow
            compact
            submitLabel="Save Asset Dossier Draft"
            submitting={createAssetMutation.isPending}
            onSubmit={async () => {
              await createAssetMutation.mutateAsync();
            }}
            steps={[
              {
                id: "asset-cat",
                eyebrow: "Asset Category",
                title: "What type of asset are you listing?",
                subtitle: "Each category loads its own structured legal & verification dossier fields.",
                render: ({ advance }) => (
                  <FlowSelectionCards
                    columns={2}
                    value={assetCategory}
                    onChange={(next) => {
                      setAssetCategory(next);
                      setDossierFields({});
                    }}
                    autoAdvance={advance}
                    options={FINDR_ASSET_CATEGORIES.map((c) => ({
                      value: c,
                      label: FINDR_ASSET_CATEGORY_META[c].label,
                      description: FINDR_ASSET_CATEGORY_META[c].description,
                    }))}
                  />
                ),
              },
              {
                id: "asset-identity",
                eyebrow: "Identity & Objective",
                title: "Name and position your asset",
                subtitle: "Tell prospective partners or investors what this asset is and what you are seeking.",
                validate: () => {
                  if (assetTitle.trim().length < 2) return "Enter an asset title (at least 2 characters).";
                  if (assetSummary.trim().length < 10) return "Add a brief executive summary (at least 10 characters).";
                  return null;
                },
                render: () => (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-asset-title">Asset title</Label>
                      <Input
                        id="pf-asset-title"
                        value={assetTitle}
                        onChange={(e) => setAssetTitle(e.target.value)}
                        placeholder="e.g. 2,400 sqm Titled Commercial Parcel — Lekki Corridor"
                        className="h-11 rounded-xl"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Listing objective</Label>
                      <FlowSelectionCards
                        columns={2}
                        value={assetIntent}
                        onChange={(next) => setAssetIntent(next)}
                        options={FINDR_LISTING_INTENTS.map((i) => ({
                          value: i,
                          label: FINDR_LISTING_INTENT_LABELS[i],
                        }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-asset-summary">Executive summary</Label>
                      <Textarea
                        id="pf-asset-summary"
                        rows={3}
                        value={assetSummary}
                        onChange={(e) => setAssetSummary(e.target.value)}
                        placeholder="Legal standing, commercial utility, and capital or partnership terms."
                        className="rounded-xl"
                      />
                    </div>
                  </div>
                ),
              },
              {
                id: "asset-location",
                eyebrow: "Location & Indicative Value",
                title: "Where is it located and how is it valued?",
                subtitle: "Declared values are never presented as verified appraisals until attested in AURION.",
                render: () => (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Country</Label>
                      <FlowSearchSelect
                        options={AFRICAN_COUNTRIES}
                        value={assetCountry}
                        onChange={setAssetCountry}
                        placeholder="Search country…"
                        maxInitial={8}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="pf-asset-city">City / State</Label>
                        <Input
                          id="pf-asset-city"
                          value={assetCity}
                          onChange={(e) => setAssetCity(e.target.value)}
                          placeholder="Lagos"
                          className="h-11 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="pf-asset-ask">Indicative USD (optional)</Label>
                        <Input
                          id="pf-asset-ask"
                          type="number"
                          min={0}
                          value={assetAskingUsd}
                          onChange={(e) => setAssetAskingUsd(e.target.value)}
                          placeholder="250000"
                          className="h-11 rounded-xl font-mono"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-asset-val-basis">Valuation basis (optional)</Label>
                      <Input
                        id="pf-asset-val-basis"
                        value={assetValuationBasis}
                        onChange={(e) => setAssetValuationBasis(e.target.value)}
                        placeholder="e.g. Independent RICS appraisal, comparable sales"
                        className="h-11 rounded-xl"
                      />
                    </div>
                  </div>
                ),
              },
              {
                id: "asset-dossier",
                eyebrow: `${FINDR_ASSET_CATEGORY_META[assetCategory].shortLabel} Dossier`,
                title: "Category-specific evidence details",
                subtitle: FINDR_ASSET_CATEGORY_META[assetCategory].description,
                validate: () => {
                  const missing = activeDossierSchema.find(
                    (f) => f.required && !(dossierFields[f.key] ?? "").trim(),
                  );
                  return missing ? `Please provide ${missing.label}.` : null;
                },
                render: () => (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {activeDossierSchema.map((field) => (
                      <div key={field.key} className="space-y-1">
                        <Label htmlFor={`pf-dossier-${field.key}`} className="text-xs">
                          {field.label}
                          {field.required ? " *" : ""}
                        </Label>
                        <Input
                          id={`pf-dossier-${field.key}`}
                          value={dossierFields[field.key] ?? ""}
                          onChange={(e) =>
                            setDossierFields((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className="h-10 rounded-xl text-xs"
                        />
                      </div>
                    ))}
                  </div>
                ),
              },
              {
                id: "asset-review",
                eyebrow: "Final Review",
                title: "Confirm asset dossier draft",
                subtitle: "Review your record before saving. Drafts stay private until reviewed and published.",
                isReview: true,
                render: () => (
                  <FlowReviewCard
                    rows={[
                      { label: "Category", value: FINDR_ASSET_CATEGORY_META[assetCategory].label },
                      { label: "Title", value: assetTitle },
                      { label: "Objective", value: FINDR_LISTING_INTENT_LABELS[assetIntent] },
                      { label: "Location", value: [assetCity, assetCountry].filter(Boolean).join(", ") },
                      {
                        label: "Indicative value",
                        value: assetAskingUsd ? formatUsdCompact(Number(assetAskingUsd)) : "Undisclosed",
                      },
                      { label: "Valuation basis", value: assetValuationBasis || "Not provided" },
                    ]}
                    notice="Saving creates a private dossier draft. Submit it from My Assets for DOT review before publication. Legal verification and formal offerings are governed by AURION."
                  />
                ),
              },
            ]}
          />
        </DialogContent>
      </Dialog>

      {/* STRUCTURED ENQUIRY — PROGRESSIVE 2-STEP FLOW */}
      <Dialog open={enquiryTarget !== null} onOpenChange={(o) => !o && setEnquiryTarget(null)}>
        <DialogContent className="max-w-lg rounded-[28px] p-4 sm:p-6">
          <DialogHeader className="sr-only">
            <DialogTitle>Send Enquiry</DialogTitle>
            <DialogDescription>Structured 2-step FINDR enquiry flow</DialogDescription>
          </DialogHeader>
          {enquiryTarget && (
            <ProgressiveFlow
              compact
              submitLabel="Send Enquiry"
              submitting={enquiryMutation.isPending}
              onSubmit={async () => {
                await enquiryMutation.mutateAsync();
              }}
              steps={[
                {
                  id: "enq-type",
                  eyebrow: enquiryTarget.listingTitle,
                  title: "What is your enquiry about?",
                  subtitle: "Select the closest mandate so the listing owner can respond efficiently.",
                  render: ({ advance }) => (
                    <FlowSelectionCards
                      columns={1}
                      value={enquiryType}
                      onChange={setEnquiryType}
                      autoAdvance={advance}
                      options={[
                        { value: "investment", label: "Investment Interest", description: "Discuss capital participation and terms." },
                        { value: "dossier_access", label: "Request Full Dossier Access", description: "Request investor-tier documents and financials." },
                        { value: "capital_partner", label: "Capital Partner Collaboration", description: "Co-investment, syndicate, or institutional mandate." },
                        { value: "partnership", label: "Strategic Partnership", description: "Commercial distribution, supply, or market partnership." },
                        { value: "general", label: "General Enquiry", description: "Introduction or clarification question." },
                      ]}
                    />
                  ),
                },
                {
                  id: "enq-msg",
                  eyebrow: "Your Message",
                  title: "Introduce your mandate",
                  subtitle: "Recorded directly inside BUILD Enquiries so the owner can review and respond.",
                  isReview: true,
                  validate: () =>
                    enquiryMessage.trim().length < 10
                      ? "Please write at least 10 characters introducing your enquiry."
                      : null,
                  render: () => (
                    <div className="space-y-3">
                      <Label htmlFor="pf-enq-msg">Message to {enquiryTarget.listingTitle}</Label>
                      <Textarea
                        id="pf-enq-msg"
                        rows={4}
                        value={enquiryMessage}
                        onChange={(e) => setEnquiryMessage(e.target.value)}
                        placeholder="Introduce your organization, mandate, and what information you would like to review."
                        className="rounded-xl"
                      />
                    </div>
                  ),
                },
              ]}
            />
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
