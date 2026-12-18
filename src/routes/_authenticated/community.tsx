import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { QRCodeCanvas } from "qrcode.react";
import { Users, Loader2, Copy, Plus, Gauge, CheckCircle2, TrendingUp, Coins, Lock } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { formatNaira } from "@/lib/constants";
import { COMMUNITY_TYPES, COMMUNITY_TYPE_LABELS, type CommunityType } from "@/lib/communities";
import { EmptyState } from "@/components/dot/DotPrimitives";

export const Route = createFileRoute("/_authenticated/community")({
  head: () => ({ meta: [{ title: "Community OS — BUILD" }] }),
  component: CommunityPage,
});

interface FounderInfo {
  user_id: string;
  venture_name: string | null;
  vantage_point: number | null;
  stage: string | null;
  current_valuation: number | null;
}

interface MemberRow {
  id: string;
  community_id: string;
  founder_id: string;
  status: string;
  joined_at: string;
  founder_profiles: FounderInfo | null;
}


function CommunityPage() {
  const { user, roles, loading } = useAuth();
  const qc = useQueryClient();
  const isAuthorized =
    roles.includes("community_leader") ||
    roles.includes("admin") ||
    roles.includes("super_admin");

  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [region, setRegion] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [ctype, setCtype] = useState<CommunityType>("interest");
  const [visibility, setVisibility] = useState<"public" | "invite_only">("public");
  const [university, setUniversity] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");

  const { data: myCommunities = [], isLoading } = useQuery({
    queryKey: ["my-community", user?.id],
    enabled: !!user && isAuthorized,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("communities")
        .select("id, name, description, category, region, leader_id, created_at, updated_at")
        .eq("leader_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!data || data.length === 0) return [];
      const { data: code } = await supabase.rpc("get_my_referral_code");
      const referralCode = (code as string | null) ?? "";
      return data.map((row) => ({ ...row, referral_code: referralCode }));
    },
  });

  const community =
    myCommunities.find((c) => c.id === selectedCommunityId) ?? myCommunities[0] ?? null;

  const { data: members = [] } = useQuery({
    queryKey: ["community-members", community?.id],
    enabled: !!community,
    queryFn: async (): Promise<MemberRow[]> => {
      const { data: rows, error } = await supabase
        .from("community_members")
        .select("*")
        .eq("community_id", community!.id);
      if (error) throw error;
      const list = rows ?? [];
      if (list.length === 0) return [];
      const ids = list.map((r) => r.founder_id);
      const { data: profiles } = await supabase
        .from("founder_profiles")
        .select("user_id, venture_name, vantage_point, stage, current_valuation")
        .in("user_id", ids);
      const map = new Map((profiles ?? []).map((p) => [p.user_id, p]));
      return list.map((r) => ({
        ...r,
        founder_profiles: map.get(r.founder_id) ?? null,
      }));
    },
  });

  async function createCommunity(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("communities").insert({
        name,
        description,
        region,
        category,
        community_type: ctype,
        visibility,
        university_name: ctype === "university" ? university.trim() || null : null,
        city: city.trim() || null,
        country: country.trim() || null,
        leader_id: user.id,
      });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["my-community", user.id] });
      toast.success("Community created!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create");
    } finally {
      setBusy(false);
    }
  }

  if (loading || isLoading) {
    return (
      <AppShell>
        <div className="flex justify-center py-16">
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
          title="Community Leader role required"
          description="Enable the Community Leader role from your profile menu to launch and manage a founder hub, or explore existing BUILD communities."
          action={
            <Button variant="default" className="rounded-full" asChild>
              <Link to="/explore-communities">Explore communities</Link>
            </Button>
          }
        />
      </AppShell>
    );
  }

  if (!community) {
    return (
      <AppShell>
        <h1 className="font-display text-3xl font-bold">Create your community</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Launch your community and start onboarding founders.
        </p>
        <form onSubmit={createCommunity} className="mt-6 max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6">
          <div className="space-y-2">
            <Label htmlFor="name">Community name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Lagos Builders" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="region">Region</Label>
              <Input id="region" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Lagos, Nigeria" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cat">Category</Label>
              <Input id="cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Tech / Agric" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ctype">Community type</Label>
              <select id="ctype" value={ctype} onChange={(e) => setCtype(e.target.value as CommunityType)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                {COMMUNITY_TYPES.map((t) => <option key={t} value={t}>{COMMUNITY_TYPE_LABELS[t]}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="vis">Who can join</Label>
              <select id="vis" value={visibility} onChange={(e) => setVisibility(e.target.value as "public" | "invite_only")} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="public">Anyone on BUILD</option>
                <option value="invite_only">Invite link only</option>
              </select>
            </div>
            {ctype === "university" && (
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="uni">University</Label>
                <Input id="uni" value={university} onChange={(e) => setUniversity(e.target.value)} placeholder="University of Port Harcourt" />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input id="country" value={country} onChange={(e) => setCountry(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="desc">Description</Label>
            <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <Button type="submit" variant="hero" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Create community
          </Button>
        </form>
      </AppShell>
    );
  }

  const joinUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/join/${community.referral_code}`;
  const activeCount = members.filter((m) => m.status === "active").length;
  const withVantage = members.filter((m) => (m.founder_profiles as { vantage_point?: number } | null)?.vantage_point).length;
  const avgVantage = members.length
    ? Math.round(
        members.reduce((s, m) => s + ((m.founder_profiles as { vantage_point?: number } | null)?.vantage_point ?? 0), 0) /
          members.length,
      )
    : 0;

  const avgValuation = members.length
    ? Math.round(
        members.reduce((s, m) => s + Number((m.founder_profiles as { current_valuation?: number } | null)?.current_valuation ?? 0), 0) /
          members.length,
      )
    : 0;

  return (
    <AppShell>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">{community.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{community.description}</p>
        </div>
        {myCommunities.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {myCommunities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCommunityId(c.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  c.id === community.id
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Members" value={members.length} icon={Users} />
        <Stat label="Active founders" value={activeCount} icon={TrendingUp} />
        <Stat label="AVA completed" value={withVantage} icon={CheckCircle2} />
        <Stat label="Avg AVA" value={avgVantage} icon={Gauge} />
        <Stat label="Avg model estimate" value={formatNaira(avgValuation)} icon={Coins} isValuation />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">Members</h2>
          {members.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No members yet. Share your referral link to onboard founders.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Venture</th>
                    <th className="pb-2 font-medium">Stage</th>
                    <th className="pb-2 font-medium">AVA</th>
                    <th className="pb-2 font-medium text-right">Model estimate</th>
                    <th className="pb-2 font-medium text-right">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {members.map((m) => {
                    const fp = m.founder_profiles as { venture_name?: string; vantage_point?: number; stage?: string; current_valuation?: number } | null;
                    return (
                      <tr key={m.id}>
                        <td className="py-2.5 font-medium text-foreground">{fp?.venture_name ?? "—"}</td>
                        <td className="py-2.5 text-muted-foreground">{fp?.stage ?? "—"}</td>
                        <td className="py-2.5 text-foreground">{fp?.vantage_point ?? 0}</td>
                        <td className="py-2.5 text-right font-display font-semibold text-primary">{formatNaira(fp?.current_valuation ?? 0)}</td>
                        <td className="py-2.5 text-right text-muted-foreground">{new Date(m.joined_at).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-lg font-semibold">Invite founders</h2>
            <div className="mt-4 flex justify-center rounded-xl bg-white p-4">
              <QRCodeCanvas value={joinUrl} size={140} />
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Referral code</p>
            <div className="mt-1 flex items-center gap-2">
              <code className="flex-1 rounded-lg bg-muted px-3 py-2 text-sm font-medium">{community.referral_code}</code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  navigator.clipboard.writeText(joinUrl);
                  toast.success("Invite link copied!");
                }}
              >
                <Copy className="size-4" />
              </Button>
            </div>
            <p className="mt-2 break-all text-xs text-muted-foreground">{joinUrl}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">Referral Performance</h2>
            <div className="mt-4 space-y-3">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Total Joins (Signups)</span>
                <span className="font-bold text-foreground">{members.length}</span>
              </div>
              <p className="text-xs text-muted-foreground">Link visit and conversion tracking for communities is coming soon.</p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value, icon: Icon, isValuation }: { label: string; value: string | number; icon: typeof Users; isValuation?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="size-4 text-primary" />
      </div>
      <p className={`mt-3 font-display font-bold ${isValuation ? 'text-xl text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-pink-400' : 'text-3xl'}`}>
        {value}
      </p>
    </div>
  );
}

