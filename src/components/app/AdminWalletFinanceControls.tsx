import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getAdminWalletSettingsFn } from "@/lib/admin.functions";
import { formatDot } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SETTING_META: Record<
  string,
  { label: string; unit: string; placeholder: string; hint: string }
> = {
  purchase_price_usd: {
    label: "Credit Price (USD / DOT)",
    unit: "USD",
    placeholder: "5",
    hint: "Server-authoritative USD price per DOT credit.",
  },
  ngn_per_usd: {
    label: "Daily FX Rate (NGN / USD)",
    unit: "NGN",
    placeholder: "1600",
    hint: "Required for Paystack checkout; expires automatically after fx_max_age_hours.",
  },
  min_purchase_dot: {
    label: "Minimum Purchase (DOT)",
    unit: "DOT",
    placeholder: "200",
    hint: "Smallest DOT credit order allowed at checkout.",
  },
  fx_max_age_hours: {
    label: "FX Freshness Window (Hours)",
    unit: "hrs",
    placeholder: "24",
    hint: "Checkout pauses automatically if the FX rate is older than this window.",
  },
};

export function AdminWalletFinanceControls() {
  const qc = useQueryClient();
  const fetchSettings = useServerFn(getAdminWalletSettingsFn);

  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [busyTransferId, setBusyTransferId] = useState<string | null>(null);
  const [transferFilter, setTransferFilter] = useState<"pending" | "all">("pending");

  const [settingValues, setSettingValues] = useState<Record<string, string>>({});
  const [settingReason, setSettingReason] = useState("");
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const transfersQuery = useQuery({
    queryKey: ["admin-transfer-requests"],
    queryFn: async () => {
      const [{ data: rows, error }, { data: profiles }] = await Promise.all([
        supabase
          .from("transfer_requests")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("profiles").select("id, name, dot_id, email"),
      ]);
      if (error) throw error;
      const pmap = new Map((profiles ?? []).map((p) => [p.id, p]));
      return (rows ?? []).map((r) => ({
        ...r,
        sender: pmap.get(r.sender_id),
        recipient: pmap.get(r.recipient_id),
      }));
    },
  });

  const settingsQuery = useQuery({
    queryKey: ["admin-wallet-settings"],
    queryFn: () => fetchSettings(),
  });

  const reconciliationQuery = useQuery({
    queryKey: ["admin-wallet-reconciliation"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("wallet_reconciliation");
      if (error) throw error;
      return data ?? [];
    },
  });

  async function handleReviewTransfer(requestId: string, approve: boolean) {
    const reason = (reviewReasons[requestId] ?? "").trim();
    if (!approve && reason.length < 3) {
      toast.error("Provide a short rejection reason (at least 3 characters).");
      return;
    }
    setBusyTransferId(requestId);
    try {
      const { error } = await supabase.rpc("review_dot_transfer", {
        _request_id: requestId,
        _approve: approve,
        _reason: reason || (approve ? "Approved by finance admin" : "Rejected by finance admin"),
      });
      if (error) throw error;
      toast.success(
        approve
          ? "Transfer approved and settled on the immutable ledger."
          : "Transfer request rejected.",
      );
      setReviewReasons((prev) => ({ ...prev, [requestId]: "" }));
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-transfer-requests"] }),
        qc.invalidateQueries({ queryKey: ["admin-wallets"] }),
        qc.invalidateQueries({ queryKey: ["admin-audit"] }),
        qc.invalidateQueries({ queryKey: ["admin-wallet-reconciliation"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transfer review failed");
    } finally {
      setBusyTransferId(null);
    }
  }

  async function handleUpdateSetting(key: string) {
    const raw = (settingValues[key] ?? "").trim();
    const numeric = Number(raw);
    if (!raw || !Number.isFinite(numeric) || numeric <= 0) {
      toast.error("Enter a valid positive number.");
      return;
    }
    const reason = settingReason.trim() || `Updated ${key} via Admin Control Room`;
    setSavingKey(key);
    try {
      const { error } = await supabase.rpc("update_wallet_setting", {
        _key: key,
        _value: numeric,
        _reason: reason,
      });
      if (error) throw error;
      toast.success(`Updated ${SETTING_META[key]?.label ?? key}.`);
      setSettingValues((prev) => ({ ...prev, [key]: "" }));
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-wallet-settings"] }),
        qc.invalidateQueries({ queryKey: ["admin-audit"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Setting update failed");
    } finally {
      setSavingKey(null);
    }
  }

  const allTransfers = transfersQuery.data ?? [];
  const pendingTransfers = allTransfers.filter((t) => t.status === "pending");
  const visibleTransfers = transferFilter === "pending" ? pendingTransfers : allTransfers;

  const settings = settingsQuery.data?.settings ?? [];
  const fxRow = settings.find((s) => s.key === "ngn_per_usd");
  const fxMaxHours = Number(settings.find((s) => s.key === "fx_max_age_hours")?.value ?? 24);
  const fxAgeHours =
    fxRow?.updated_at && fxRow.value != null
      ? (Date.now() - new Date(fxRow.updated_at).getTime()) / (1000 * 60 * 60)
      : null;
  const fxStale = fxRow?.value == null || fxAgeHours === null || fxAgeHours > fxMaxHours;

  const mismatches = reconciliationQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* 1. P2P Credit Transfer Review Queue */}
      <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
              <ArrowLeftRight className="size-4 text-primary" />
              Peer Transfer Review Queue
              {pendingTransfers.length > 0 && (
                <Badge variant="default" className="tabular-nums">
                  {pendingTransfers.length} pending
                </Badge>
              )}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Pending DOT credit transfers hold sender balance until approved or rejected here.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(["pending", "all"] as const).map((tab) => (
              <Button
                key={tab}
                type="button"
                size="sm"
                variant={transferFilter === tab ? "default" : "outline"}
                className="h-8 rounded-full px-3 text-xs capitalize"
                onClick={() => setTransferFilter(tab)}
              >
                {tab === "pending"
                  ? `Pending (${pendingTransfers.length})`
                  : `All (${allTransfers.length})`}
              </Button>
            ))}
          </div>
        </div>

        {transfersQuery.isPending ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading transfer requests…
          </div>
        ) : visibleTransfers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            {transferFilter === "pending"
              ? "No pending DOT credit transfers awaiting review."
              : "No transfer requests recorded yet."}
          </p>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border">
            {visibleTransfers.map((req) => (
              <div key={req.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <p className="text-sm font-semibold text-foreground tabular-nums">
                      {formatDot(Number(req.amount))} DOT{" "}
                      <span className="font-normal text-muted-foreground">
                        · {req.sender?.name ?? req.sender?.email ?? req.sender_id.slice(0, 8)} (
                        {req.sender?.dot_id ?? "—"}) →{" "}
                        {req.recipient?.name ??
                          req.recipient?.email ??
                          req.recipient_id.slice(0, 8)}{" "}
                        ({req.recipient?.dot_id ?? "—"})
                      </span>
                    </p>
                    <p className="text-muted-foreground">
                      {req.note || "No note"} · {new Date(req.created_at).toLocaleString()}
                    </p>
                  </div>
                  <Badge
                    variant={
                      req.status === "approved"
                        ? "default"
                        : req.status === "pending"
                          ? "secondary"
                          : "destructive"
                    }
                    className="capitalize"
                  >
                    {req.status}
                  </Badge>
                </div>

                {req.status === "pending" && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      value={reviewReasons[req.id] ?? ""}
                      onChange={(e) =>
                        setReviewReasons((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Audit note (required to reject)"
                      className="h-9 text-xs sm:max-w-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="default"
                        disabled={busyTransferId === req.id}
                        onClick={() => handleReviewTransfer(req.id, true)}
                      >
                        {busyTransferId === req.id ? (
                          <Loader2 className="mr-1 size-3.5 animate-spin" />
                        ) : (
                          <Check className="mr-1 size-3.5" />
                        )}
                        Approve &amp; Settle
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busyTransferId === req.id}
                        onClick={() => handleReviewTransfer(req.id, false)}
                      >
                        <X className="mr-1 size-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Server Wallet Pricing, Daily FX Rate & Ledger Reconciliation */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-border bg-card p-5 space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
                <SlidersHorizontal className="size-4 text-primary" />
                Credit Pricing &amp; Daily FX Controls
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Server-authoritative Paystack checkout settings. Every update writes to{" "}
                <span className="font-mono">admin_audit_log</span>.
              </p>
            </div>
            <Badge variant={fxStale ? "destructive" : "secondary"}>
              {fxStale ? "FX Rate Required / Stale" : "FX Rate Fresh"}
            </Badge>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wallet-setting-reason" className="text-xs">
              Audit reason (applied to updates below)
            </Label>
            <Input
              id="wallet-setting-reason"
              value={settingReason}
              onChange={(e) => setSettingReason(e.target.value)}
              placeholder="e.g. Daily CBN / market FX refresh"
              className="h-9 text-xs"
            />
          </div>

          {settingsQuery.isPending ? (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading pricing settings…
            </div>
          ) : settingsQuery.isError ? (
            <p className="text-xs text-destructive">Could not load server wallet settings.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.keys(SETTING_META).map((key) => {
                const meta = SETTING_META[key];
                const row = settings.find((s) => s.key === key);
                const currentVal = row?.value != null ? String(row.value) : "Unset";
                return (
                  <div
                    key={key}
                    className="space-y-2 rounded-xl border border-border bg-muted/25 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">{meta.label}</span>
                      <span className="font-mono text-xs font-bold text-primary">
                        {currentVal} {row?.value != null ? meta.unit : ""}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{meta.hint}</p>
                    {row?.updated_at && (
                      <p className="text-[10px] text-muted-foreground">
                        Updated {new Date(row.updated_at).toLocaleString()}
                      </p>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <Input
                        type="number"
                        step="any"
                        min={0.01}
                        placeholder={meta.placeholder}
                        value={settingValues[key] ?? ""}
                        onChange={(e) =>
                          setSettingValues((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="h-8 font-mono text-xs"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 shrink-0 text-xs"
                        disabled={savingKey === key}
                        onClick={() => handleUpdateSetting(key)}
                      >
                        {savingKey === key ? <Loader2 className="size-3.5 animate-spin" /> : "Save"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-foreground">
              Ledger Reconciliation
            </h3>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2"
              onClick={() => void reconciliationQuery.refetch()}
            >
              <RefreshCw className="size-3.5" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Compares every wallet balance against the append-only{" "}
            <span className="font-mono">ledger_entries</span> sum.
          </p>
          {reconciliationQuery.isPending ? (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Checking ledger…
            </div>
          ) : mismatches.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary/8 p-3.5 text-xs text-foreground">
              <CheckCircle2 className="size-4 shrink-0 text-primary" />
              <span>All wallets match the append-only credit ledger (0 discrepancies).</span>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{mismatches.length} wallet discrepancy(ies) detected.</span>
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto text-[11px]">
                {mismatches.map((m) => (
                  <div
                    key={m.user_id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border p-2 font-mono"
                  >
                    <span className="truncate">{m.user_id.slice(0, 8)}</span>
                    <span className="text-destructive">
                      Δ {formatDot(Number(m.difference))} DOT
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
