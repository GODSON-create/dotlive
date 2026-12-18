import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  Compass,
  Filter,
  Loader2,
  Lock,
  MapPin,
  MessageSquarePlus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { INDUSTRIES, VENTURE_STAGES } from "@/lib/constants";
import {
  createFindrEnquiryFn,
  listFindrMarketplaceFn,
  toggleFindrWatchlistFn,
} from "@/lib/findr.functions";
import { EmptyState, StatusIndicator } from "@/components/dot/DotPrimitives";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/investor")({
  head: () => ({
    meta: [
      { title: "Investor Portal — BUILD" },
      {
        name: "description",
        content: "Browse DOT-reviewed ventures, manage your watchlist, and send structured enquiries.",
      },
    ],
  }),
  component: InvestorPage,
});

interface CanonicalVenture {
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

function InvestorPage() {
  const { user, roles, loading } = useAuth();
  const qc = useQueryClient();

  const isAuthorized =
    roles.includes("investor") || roles.includes("admin") || roles.includes("super_admin");

  const [industry, setIndustry] = useState("all");
  const [stage, setStage] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);

  const [enquiryVenture, setEnquiryVenture] = useState<CanonicalVenture | null>(null);
  const [enquiryMessage, setEnquiryMessage] = useState("");

  const listMarketplace = useServerFn(listFindrMarketplaceFn);
  const toggleWatchlist = useServerFn(toggleFindrWatchlistFn);
  const createEnquiry = useServerFn(createFindrEnquiryFn);

  const query = useQuery({
    queryKey: ["findr-marketplace", user?.id],
    queryFn: () => listMarketplace(),
    enabled: !!user && isAuthorized,
  });

  const ventures = useMemo(
    () => (query.data?.ventures ?? []) as CanonicalVenture[],
    [query.data?.ventures],
  );
  const savedSet = useMemo(() => {
    const rows = (query.data?.watchlist ?? []) as Array<{
      listing_type: string;
      listing_id: string;
    }>;
    return new Set(rows.filter((w) => w.listing_type === "venture").map((w) => w.listing_id));
  }, [query.data?.watchlist]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ventures.filter((v) => {
      if (industry !== "all" && v.sector !== industry) return false;
      if (stage !== "all" && v.stage !== stage) return false;
      if (savedOnly && !savedSet.has(v.id)) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.sector.toLowerCase().includes(q) ||
        (v.tagline ?? "").toLowerCase().includes(q) ||
        (v.country ?? "").toLowerCase().includes(q)
      );
    });
  }, [ventures, industry, stage, savedOnly, savedSet, searchQuery]);

  const watchlistMutation = useMutation({
    mutationFn: (ventureId: string) =>
      toggleWatchlist({ data: { listingType: "venture", listingId: ventureId } }),
    onSuccess: (res) => {
      toast.success(res.saved ? "Saved to your watchlist." : "Removed from watchlist.");
      void qc.invalidateQueries({ queryKey: ["findr-marketplace"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not update watchlist"),
  });

  const enquiryMutation = useMutation({
    mutationFn: () => {
      if (!enquiryVenture) throw new Error("No venture selected");
      return createEnquiry({
        data: {
          listingType: "venture",
          listingId: enquiryVenture.id,
          enquiryType: "investment",
          message: enquiryMessage,
        },
      });
    },
    onSuccess: () => {
      toast.success("Structured enquiry delivered to the founder's FINDR inbox.");
      setEnquiryVenture(null);
      setEnquiryMessage("");
      void qc.invalidateQueries({ queryKey: ["findr-marketplace"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not send enquiry"),
  });

  if (loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (!isAuthorized) {
    return (
      <AppShell>
        <EmptyState
          icon={Lock}
          title="Investor access required"
          description="The Investor Portal is restricted to approved investor and administrative accounts. You can continue exploring published ventures through FINDR."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="default" className="rounded-full" asChild>
                <Link to="/findr">
                  <Compass className="size-4" />
                  Browse FINDR
                </Link>
              </Button>
              <Button variant="outline" className="rounded-full" asChild>
                <Link to="/invest">Invest overview</Link>
              </Button>
            </div>
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Briefcase className="size-3.5" />
            Canonical Deal Flow
          </p>
          <h1 className="font-display text-3xl font-bold text-foreground">Investor Portal</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Evaluate DOT-reviewed ventures, track your watchlist, and send structured enquiries.
          </p>
        </div>
        <Button variant="outline" className="w-fit rounded-full" asChild>
          <Link to="/findr">
            <Compass className="size-4" />
            Open Full FINDR Marketplace
          </Link>
        </Button>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Filter className="size-4 text-primary" /> Filters
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="inv-search" className="text-xs text-muted-foreground">
              Search
            </Label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="inv-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name, sector, country"
                className="pl-8"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Sector</Label>
            <Select value={industry} onValueChange={setIndustry}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sectors</SelectItem>
                {INDUSTRIES.map((i) => (
                  <SelectItem key={i} value={i}>
                    {i}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Stage</Label>
            <Select value={stage} onValueChange={setStage}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stages</SelectItem>
                {VENTURE_STAGES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setSavedOnly((s) => !s)}
              className={cn(
                "flex h-10 w-full items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors",
                savedOnly
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <Bookmark className="size-4" fill={savedOnly ? "currentColor" : "none"} />
              Saved only ({savedSet.size})
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <Badge variant="secondary">
          {filtered.length} published {filtered.length === 1 ? "venture" : "ventures"}
        </Badge>
      </div>

      {query.isPending ? (
        <div className="mt-8 flex justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Compass}
            title="No published ventures match these filters"
            description="Adjust your sector, stage, or watchlist filters, or check back as reviewed ventures publish to FINDR."
          />
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((v) => {
            const isSaved = savedSet.has(v.id);
            return (
              <article
                key={v.id}
                className="flex flex-col justify-between gap-4 rounded-[24px] border border-border bg-card p-5 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base font-bold text-foreground">
                        {v.name}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <MapPin className="size-3 shrink-0" />
                        {[v.city, v.country].filter(Boolean).join(", ") || "Africa"}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={isSaved ? "Remove from watchlist" : "Save to watchlist"}
                      onClick={() => watchlistMutation.mutate(v.id)}
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors",
                        isSaved
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Bookmark className="size-4" fill={isSaved ? "currentColor" : "none"} />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                      {v.sector}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                      {v.stage}
                    </span>
                    <StatusIndicator label="DOT Reviewed" tone="emerald" />
                  </div>

                  <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                    {v.tagline ||
                      v.business_model ||
                      "Reviewed DOT venture profile available for investor inspection."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <Button variant="outline" size="sm" className="h-8 rounded-full text-xs" asChild>
                    <Link to="/venture/$slug" params={{ slug: v.slug }}>
                      Inspect dossier
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                  {v.owner_id !== user?.id && (
                    <Button
                      size="sm"
                      className="h-8 rounded-full text-xs"
                      onClick={() => setEnquiryVenture(v)}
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
      )}

      <Dialog
        open={enquiryVenture !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEnquiryVenture(null);
            setEnquiryMessage("");
          }
        }}
      >
        <DialogContent className="max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold">
              Send Investor Enquiry
            </DialogTitle>
            <DialogDescription>
              {enquiryVenture
                ? `Delivered directly to ${enquiryVenture.name}'s FINDR enquiry inbox.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="inv-enq-msg">Introduction &amp; mandate (min 10 characters)</Label>
            <Textarea
              id="inv-enq-msg"
              rows={4}
              value={enquiryMessage}
              onChange={(e) => setEnquiryMessage(e.target.value)}
              placeholder="Share your investment thesis, cheque range, or dossier questions for the founding team."
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEnquiryVenture(null)}>
              Cancel
            </Button>
            <Button
              disabled={enquiryMutation.isPending || enquiryMessage.trim().length < 10}
              onClick={() => enquiryMutation.mutate()}
            >
              {enquiryMutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Send enquiry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
