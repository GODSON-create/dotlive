import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  CreditCard,
  KeyRound,
  Landmark,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Vault,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { WalletShell, type WalletDestination } from "@/components/wallet/WalletShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useMyPayments,
  useMyProfile,
  useMyTransferRequests,
  useTransactions,
  useWallet,
} from "@/hooks/use-dot-data";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  getWalletCheckoutQuote,
  initPaystackPayment,
  verifyPaystackPayment,
} from "@/lib/paystack.functions";
import { getUnifiedWalletContextFn, listMyFindrAssetsFn } from "@/lib/findr.functions";
import { listMyVentures } from "@/lib/ventures.functions";
import { TransferDialog } from "@/components/app/TransferDialog";
import { formatDot, formatNaira } from "@/lib/constants";
import { ILLIQUID_ASSET_CLASSES, type AurionSupportedAssetSpec } from "@/lib/aurion/contracts";
import { StatusIndicator } from "@/components/dot/DotPrimitives";
import {
  CircularActionButton,
  ObsidianCommandHero,
  RealDataSparkline,
  TintedBentoTile,
} from "@/components/dot/WorkspacePrimitives";
import { SwipeDeck } from "@/components/dot/SwipeDeck";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({
    meta: [
      { title: "BUILD Wallet — Overview, Assets, Transact, Vault & Activity" },
      {
        name: "description",
        content:
          "Dedicated BUILD Wallet workspace powered by AURION separating liquid fiat/crypto holdings, illiquid real-world & venture assets, protected Vault locking, and non-cash DOT ecosystem credits.",
      },
    ],
  }),
  component: WalletPage,
});

type TransactOperation =
  "deposit" | "withdraw" | "send" | "receive" | "transfer" | "payment" | "convert";

type ActivityBucket = "all" | "requests" | "pending" | "payments" | "settled";

const ASSET_TONE: Record<string, string> = {
  NGN: "bg-primary/15 text-primary",
  USD: "bg-primary/15 text-primary",
  EUR: "bg-primary/15 text-primary",
  GBP: "bg-primary/15 text-primary",
  BTC: "bg-gold/18 text-gold",
  ETH: "bg-foreground/10 text-foreground",
  USDT: "bg-primary/15 text-primary",
  USDC: "bg-primary/15 text-primary",
  AVX: "bg-gold/18 text-gold",
  DOT: "bg-primary/15 text-primary",
};

const TRANSACT_OPS: {
  id: TransactOperation;
  label: string;
  desc: string;
  icon: typeof ArrowDownToLine;
  liveForDot: boolean;
}[] = [
  {
    id: "deposit",
    label: "Deposit",
    desc: "Top up DOT credits or inspect AURION deposit rails",
    icon: ArrowDownToLine,
    liveForDot: true,
  },
  {
    id: "transfer",
    label: "Transfer",
    desc: "Request verified internal DOT credit transfers",
    icon: Send,
    liveForDot: true,
  },
  {
    id: "receive",
    label: "Receive",
    desc: "Share your DOT Member ID or AURION address status",
    icon: ArrowDownLeft,
    liveForDot: true,
  },
  {
    id: "payment",
    label: "Payment",
    desc: "Pay for BUILD utilities (AVA, Spotlight, Events, Work, Store)",
    icon: CreditCard,
    liveForDot: true,
  },
  {
    id: "send",
    label: "Send",
    desc: "External on-chain & fiat payouts (AURION)",
    icon: ArrowUpRight,
    liveForDot: false,
  },
  {
    id: "withdraw",
    label: "Withdraw",
    desc: "Fiat & crypto withdrawals (AURION only; DOT credits non-cash)",
    icon: ArrowUpFromLine,
    liveForDot: false,
  },
  {
    id: "convert",
    label: "Convert",
    desc: "Asset-to-asset conversion via AURION",
    icon: RefreshCw,
    liveForDot: false,
  },
];

function WalletPage() {
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [destination, setDestination] = useState<WalletDestination>("overview");
  const [assetLiquidityTab, setAssetLiquidityTab] = useState<"liquid" | "illiquid">("liquid");
  const [selectedOp, setSelectedOp] = useState<TransactOperation>("deposit");
  const [selectedTransactAsset, setSelectedTransactAsset] = useState<string>("DOT");
  const [activityFilter, setActivityFilter] = useState<ActivityBucket>("all");

  const walletQuery = useWallet();
  const balance = walletQuery.data ?? 0;
  const transactionsQuery = useTransactions();
  const transactions = useMemo(() => transactionsQuery.data ?? [], [transactionsQuery.data]);
  const { data: profile } = useMyProfile();
  const transfersQuery = useMyTransferRequests();
  const transferRequests = useMemo(() => transfersQuery.data ?? [], [transfersQuery.data]);
  const paymentsQuery = useMyPayments();
  const myPayments = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data]);

  const getWalletCtx = useServerFn(getUnifiedWalletContextFn);
  const walletCtxQuery = useQuery({
    queryKey: ["unified-wallet-context", user?.id],
    queryFn: () => getWalletCtx(),
    enabled: !!user,
    staleTime: 60_000,
  });

  const listVentures = useServerFn(listMyVentures);
  const venturesQuery = useQuery({
    queryKey: ["my-ventures", user?.id],
    queryFn: () => listVentures(),
    enabled: !!user,
  });

  const listMyAssets = useServerFn(listMyFindrAssetsFn);
  const myAssetsQuery = useQuery({
    queryKey: ["wallet-my-illiquid-assets", user?.id],
    queryFn: () => listMyAssets(),
    enabled: !!user,
    staleTime: 60_000,
  });

  const [amount, setAmount] = useState(200);
  const [busy, setBusy] = useState(false);
  const [showTopUpDialog, setShowTopUpDialog] = useState(false);
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [failedVerifyRef, setFailedVerifyRef] = useState<string | null>(null);
  const verifiedRefSet = useRef<Set<string>>(new Set());
  const [receipt, setReceipt] = useState<{
    dot: number;
    naira: number;
    reference: string;
  } | null>(null);
  const [inspectLiquid, setInspectLiquid] = useState<AurionSupportedAssetSpec | null>(null);
  const [inspectIlliquid, setInspectIlliquid] = useState<{
    title: string;
    category: string;
    status: string;
    owner: string;
    detail: string;
    manageTo?: string;
    verificationNote: string;
  } | null>(null);
  const [selectedTx, setSelectedTx] = useState<(typeof transactions)[number] | null>(null);

  const dotId = profile?.dot_id ?? null;

  const initFn = useServerFn(initPaystackPayment);
  const verifyFn = useServerFn(verifyPaystackPayment);
  const quoteFn = useServerFn(getWalletCheckoutQuote);

  const quoteQuery = useQuery({
    queryKey: ["wallet-checkout-quote", Math.max(1, Math.floor(amount || 1))],
    queryFn: () => quoteFn({ data: { dotAmount: Math.max(1, Math.floor(amount || 1)) } }),
    enabled:
      (showTopUpDialog ||
        (destination === "transact" &&
          selectedOp === "deposit" &&
          selectedTransactAsset === "DOT")) &&
      amount >= 1,
    staleTime: 30_000,
  });

  const refresh = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["wallet"] });
    void qc.invalidateQueries({ queryKey: ["transactions"] });
    void qc.invalidateQueries({ queryKey: ["transfer-requests"] });
    void qc.invalidateQueries({ queryKey: ["my-payments"] });
  }, [qc]);

  const cancelTransferMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase.rpc("cancel_dot_transfer", { _request_id: requestId });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Transfer request cancelled.");
      refresh();
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not cancel transfer request"),
  });

  const runPaystackVerify = useCallback(
    async (reference: string) => {
      setVerifying(true);
      setFailedVerifyRef(null);
      try {
        const res = await verifyFn({ data: { reference } });
        if (res.status === "success") {
          setReceipt({ dot: res.dotAmount, naira: res.nairaAmount ?? 0, reference });
          toast.success("DOT credits settled to your account.");
          refresh();
          void navigate({ to: "/wallet", replace: true });
        } else if (res.status === "pending") {
          toast.info("Payment is still confirming with Paystack. Check Activity shortly.");
          refresh();
          void navigate({ to: "/wallet", replace: true });
        } else {
          toast.error("Payment verification could not be completed.");
          refresh();
          void navigate({ to: "/wallet", replace: true });
        }
      } catch (e) {
        setFailedVerifyRef(reference);
        toast.error(e instanceof Error ? e.message : "Verification failed — you can retry below.");
      } finally {
        setVerifying(false);
      }
    },
    [verifyFn, refresh, navigate],
  );

  // Wait for authenticated session hydration before verifying Paystack callback reference
  useEffect(() => {
    if (authLoading || !user || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref");
    if (!reference || verifiedRefSet.current.has(reference)) return;
    verifiedRefSet.current.add(reference);
    void runPaystackVerify(reference);
  }, [authLoading, user, runPaystackVerify]);

  function copyDotId() {
    if (!dotId) return;
    navigator.clipboard.writeText(dotId);
    setCopied(true);
    toast.success("DOT ID copied");
    setTimeout(() => setCopied(false), 1500);
  }

  async function handlePurchaseCredits() {
    setBusy(true);
    try {
      const { authorizationUrl } = await initFn({
        data: {
          dotAmount: Math.floor(amount),
          callbackUrl: `${window.location.origin}/wallet`,
        },
      });
      window.location.href = authorizationUrl;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start Paystack checkout");
      setBusy(false);
    }
  }

  const supportedLiquidAssets = walletCtxQuery.data?.supportedAssets ?? [];
  const aurionWallet = walletCtxQuery.data?.aurionWallet;
  const aurionPositions = walletCtxQuery.data?.aurionPositions;
  const aurionConnected = Boolean(aurionWallet?.ok);

  const myVentures = venturesQuery.data?.ventures ?? [];
  const myAssetListings = useMemo(
    () => myAssetsQuery.data?.assets ?? [],
    [myAssetsQuery.data?.assets],
  );
  const liveAurionPositions = aurionPositions?.ok ? aurionPositions.data : [];

  const pendingTransfers = useMemo(
    () => transferRequests.filter((r) => r.status === "pending"),
    [transferRequests],
  );
  const outgoingPendingHold = useMemo(
    () =>
      pendingTransfers
        .filter((r) => r.sender_id === user?.id)
        .reduce((sum, r) => sum + Number(r.amount ?? 0), 0),
    [pendingTransfers, user?.id],
  );
  const availableBalance = Math.max(0, balance - outgoingPendingHold);
  const minPurchaseDot = quoteQuery.data?.minPurchaseDot ?? 200;

  const creditBalanceSeries = useMemo(() => {
    if (transactions.length < 2) return [];
    const chronological = [...transactions].reverse();
    let running = 0;
    return chronological.map((t) => {
      running += Number(t.amount ?? 0);
      return running;
    });
  }, [transactions]);

  return (
    <WalletShell
      active={destination}
      onSelect={setDestination}
      dotId={dotId}
      pendingCount={pendingTransfers.length}
    >
      {verifying && (
        <div className="mb-4 flex items-center gap-2.5 rounded-[18px] border border-primary/30 bg-primary/8 p-4 text-sm font-medium text-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Verifying Paystack credit settlement…
        </div>
      )}

      {failedVerifyRef && !verifying && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-gold/40 bg-gold/10 p-4 text-xs text-foreground">
          <p>
            Payment verification for <span className="font-mono">{failedVerifyRef}</span> did not
            complete. Retry once your connection stabilizes.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-full"
            onClick={() => void runPaystackVerify(failedVerifyRef)}
          >
            <RefreshCw className="mr-1.5 size-3.5" />
            Retry verification
          </Button>
        </div>
      )}

      {/* =================================================================== */}
      {/* DESTINATION 1: OVERVIEW (Swipeable Summary Cards)                   */}
      {/* =================================================================== */}
      {destination === "overview" && (
        <div className="space-y-6">
          <ObsidianCommandHero
            eyebrow={
              <span className="inline-flex items-center gap-1.5">
                <Coins className="size-3.5 text-primary" />
                <span>Dedicated Wallet Overview · Powered by AURION</span>
              </span>
            }
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-gold">
                <ShieldCheck className="size-3.5" />
                {aurionConnected ? "AURION Connected" : "AURION Activation Pending"}
              </span>
            }
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2 sm:gap-8">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-hero-ink-muted">
                    AURION Financial Holdings (Liquid &amp; Positions)
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold tracking-tight text-hero-ink-foreground tabular-nums sm:text-4xl">
                    {aurionConnected && aurionWallet?.ok && aurionWallet.data.totalPortfolioUsd
                      ? aurionWallet.data.totalPortfolioUsd
                      : "Not Connected"}
                  </p>
                  <p className="mt-1 text-[11px] text-hero-ink-muted">
                    AURION manages financial assets &amp; settlement · Live balances appear once
                    connected
                  </p>
                </div>

                <div className="min-w-0 sm:border-l sm:border-white/10 sm:pl-6">
                  <p className="text-xs font-medium text-hero-ink-muted">
                    Non-Cash DOT Platform Credits
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold tracking-tight text-primary tabular-nums sm:text-4xl">
                    {walletQuery.isPending ? "—" : `${formatDot(balance)} DOT`}
                  </p>
                  <p className="mt-1 text-[11px] text-gold">
                    {outgoingPendingHold > 0
                      ? `${formatDot(availableBalance)} DOT available · ${formatDot(outgoingPendingHold)} DOT held for pending transfers`
                      : "Non-cash platform utility credits · Not withdrawable as money"}
                  </p>
                </div>
              </div>

              <div className="grid shrink-0 grid-cols-4 gap-2 sm:gap-4">
                <CircularActionButton
                  icon={ArrowDownToLine}
                  label="Deposit"
                  onClick={() => {
                    setSelectedOp("deposit");
                    setDestination("transact");
                  }}
                />
                <CircularActionButton
                  icon={Send}
                  label="Transfer"
                  onClick={() => {
                    setSelectedOp("transfer");
                    setDestination("transact");
                  }}
                />
                <CircularActionButton
                  icon={Vault}
                  label="Vault"
                  onClick={() => setDestination("vault")}
                />
                <CircularActionButton
                  icon={Coins}
                  label="Assets"
                  onClick={() => setDestination("assets")}
                />
              </div>
            </div>
          </ObsidianCommandHero>

          {/* Swipeable Overview Deck: Liquid vs Illiquid vs DOT Ledger */}
          <SwipeDeck
            persistKey="wallet-overview-deck"
            ariaLabel="Wallet overview slides"
            slides={[
              {
                id: "snapshot",
                label: "Holdings Snapshot",
                shortLabel: "Snapshot",
                icon: Coins,
                content: (
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <TintedBentoTile
                      label="Liquid Rails"
                      value={String(supportedLiquidAssets.length)}
                      meta="NGN, USD, EUR, GBP, BTC, ETH, USDT, USDC, AVX"
                      icon={Landmark}
                      tone="emerald"
                      onClick={() => {
                        setAssetLiquidityTab("liquid");
                        setDestination("assets");
                      }}
                    />
                    <TintedBentoTile
                      label="Illiquid Holdings"
                      value={String(myVentures.length + myAssetListings.length)}
                      meta={`${myVentures.length} venture(s) · ${myAssetListings.length} asset dossier(s)`}
                      icon={Building2}
                      tone="gold"
                      onClick={() => {
                        setAssetLiquidityTab("illiquid");
                        setDestination("assets");
                      }}
                    />
                    <TintedBentoTile
                      label="Pending Requests"
                      value={String(pendingTransfers.length)}
                      meta="Awaiting finance review"
                      icon={Clock}
                      tone="neutral"
                      onClick={() => {
                        setActivityFilter("requests");
                        setDestination("activity");
                      }}
                    />
                    <TintedBentoTile
                      label="Vault Protection"
                      value="VAULT"
                      meta="Asset-locking workspace"
                      icon={Vault}
                      tone="neutral"
                      onClick={() => setDestination("vault")}
                    />
                  </div>
                ),
              },
              {
                id: "ledger-trend",
                label: "DOT Credit Ledger",
                shortLabel: "Credit Trend",
                icon: ArrowLeftRight,
                content: (
                  <div className="rounded-[24px] border border-border bg-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Authoritative DOT Credit Balance Trend
                        </p>
                        <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                          {formatDot(balance)} DOT
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          className="h-9 rounded-full px-4"
                          onClick={() => setShowTopUpDialog(true)}
                        >
                          <Plus className="size-3.5" />
                          Buy Credits
                        </Button>
                        <TransferDialog
                          balance={balance}
                          pendingHold={outgoingPendingHold}
                          myDotId={dotId}
                          triggerSize="sm"
                          triggerClassName="h-9 w-auto rounded-full px-4"
                        />
                      </div>
                    </div>
                    <RealDataSparkline values={creditBalanceSeries} height={74} tone="emerald" />
                  </div>
                ),
              },
              {
                id: "aurion-boundaries",
                label: "AURION Account Status",
                shortLabel: "AURION Rails",
                icon: ShieldCheck,
                content: (
                  <div className="rounded-[24px] border border-border bg-card p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-base font-bold text-foreground">
                        AURION Financial Infrastructure Status
                      </p>
                      <StatusIndicator
                        label={aurionConnected ? "Connected" : "Activation Pending"}
                        tone={aurionConnected ? "emerald" : "gold"}
                      />
                    </div>
                    <p className="text-muted-foreground">
                      {aurionWallet && !aurionWallet.ok
                        ? aurionWallet.message
                        : "DOT separates non-cash utility credits from AURION financial holdings and never displays estimated or unverified balances."}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {[
                        {
                          label: "Fiat Accounts (NGN / USD / EUR / GBP)",
                          status: aurionConnected
                            ? "Active via AURION"
                            : "Available on AURION launch",
                        },
                        {
                          label: "Digital Assets (BTC / ETH / USDT / USDC / AVX)",
                          status: aurionConnected
                            ? "Active via AURION"
                            : "Available on AURION launch",
                        },
                        {
                          label: "DOT Platform Utility Credits",
                          status: "Live · Ledger-backed",
                        },
                        {
                          label: "Protected Vault & Vesting",
                          status: aurionConnected
                            ? "Active via AURION"
                            : "Available on AURION launch",
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated/50 px-3 py-2.5"
                        >
                          <span className="font-medium text-foreground">{row.label}</span>
                          <span
                            className={cn(
                              "text-[11px]",
                              row.status.startsWith("Live") || row.status.startsWith("Active")
                                ? "text-primary"
                                : "text-gold",
                            )}
                          >
                            {row.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* =================================================================== */}
      {/* DESTINATION 2: ASSETS (Liquid vs Illiquid + Asset Detail Views)     */}
      {/* =================================================================== */}
      {destination === "assets" && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Assets</h1>
              <p className="text-sm text-muted-foreground">
                Strictly separated liquid currencies/crypto and illiquid ventures, equity, real
                estate, IP, and structured ownership interests.
              </p>
            </div>
            <div className="inline-flex w-full self-start rounded-full border border-border bg-card p-1 sm:w-auto">
              {(["liquid", "illiquid"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAssetLiquidityTab(tab)}
                  className={cn(
                    "h-9 flex-1 rounded-full px-4 text-xs font-semibold capitalize transition-all sm:flex-none",
                    assetLiquidityTab === tab
                      ? "bg-hero-ink text-hero-ink-foreground dark:bg-primary dark:text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab === "liquid" ? "Liquid Assets" : "Illiquid Holdings"}
                </button>
              ))}
            </div>
          </div>

          {assetLiquidityTab === "liquid" ? (
            <div className="space-y-5">
              {/* Separated DOT Non-Cash Credits Row */}
              <div className="rounded-[22px] border border-primary/30 bg-primary/[0.05] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full bg-primary/15 font-mono text-xs font-bold text-primary">
                    DOT
                  </span>
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      DOT Platform Credits{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        (Non-Cash Utility)
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Separate from real fiat/crypto money · Cannot be withdrawn as cash
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <p className="font-display text-xl font-bold text-primary tabular-nums">
                    {formatDot(balance)} DOT
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-full"
                    onClick={() => {
                      setSelectedTransactAsset("DOT");
                      setSelectedOp("deposit");
                      setDestination("transact");
                    }}
                  >
                    Manage
                  </Button>
                </div>
              </div>

              {/* Liquid Fiat & Crypto Directory (NGN, USD, EUR, GBP, BTC, ETH, USDT, USDC, AVX) */}
              <div className="divide-y divide-border overflow-hidden rounded-[24px] border border-border bg-card">
                {supportedLiquidAssets.map((asset) => {
                  const liveBal = aurionWallet?.ok
                    ? aurionWallet.data.assets.find((b) => b.symbol === asset.symbol)
                    : undefined;
                  return (
                    <button
                      key={asset.symbol}
                      type="button"
                      onClick={() => setInspectLiquid(asset)}
                      className="flex w-full flex-col gap-2.5 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "flex size-10 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                            ASSET_TONE[asset.symbol] ?? "bg-muted text-foreground",
                          )}
                        >
                          {asset.symbol}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {asset.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {asset.network} ·{" "}
                            {asset.bucket === "fiat" ? "Fiat Rail" : "Digital Asset"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3 pl-13 sm:shrink-0 sm:justify-end sm:pl-0">
                        <div className="sm:text-right">
                          <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
                            {liveBal ? `${liveBal.availableBalance} ${asset.symbol}` : "—"}
                          </p>
                          <StatusIndicator
                            label={
                              liveBal
                                ? "AURION Connected"
                                : asset.custodyModel === "external_wallet_non_custodial_pending"
                                  ? "External Wallet · Soon"
                                  : "AURION Activation Pending"
                            }
                            tone={liveBal ? "emerald" : "gold"}
                          />
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* User's Actual Recorded Ventures, Asset Dossiers & Live AURION Positions */}
              {(myVentures.length > 0 ||
                myAssetListings.length > 0 ||
                liveAurionPositions.length > 0) && (
                <section className="space-y-2.5">
                  <h2 className="font-display text-sm font-bold text-foreground">
                    Your Recorded Venture &amp; Asset Ownership Interests
                  </h2>
                  <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-card">
                    {liveAurionPositions.map((pos) => (
                      <button
                        key={pos.positionId}
                        type="button"
                        onClick={() =>
                          setInspectIlliquid({
                            title: pos.title,
                            category: pos.category.replace(/_/g, " "),
                            status: pos.status,
                            owner: "AURION Verified Position",
                            detail: `${pos.instrumentType} · Units held: ${pos.unitsHeld}${pos.costBasisUsd ? ` · Cost basis: ${pos.costBasisUsd} USD` : ""}`,
                            manageTo: "/findr",
                            verificationNote:
                              "Synced directly from AURION investor position records.",
                          })
                        }
                        className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                            <ShieldCheck className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {pos.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground capitalize">
                              {pos.category.replace(/_/g, " ")} · {pos.unitsHeld} units ·{" "}
                              {pos.status.replace(/_/g, " ")}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                    {myVentures.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() =>
                          setInspectIlliquid({
                            title: v.name,
                            category: "Venture Equity / Operating Record",
                            status: v.lifecycle_status,
                            owner: "DOT Venture Registry",
                            detail: `${v.sector} · ${v.stage}${v.country ? ` · ${v.country}` : ""}`,
                            manageTo: `/build/ventures/${v.id}`,
                            verificationNote:
                              "Profile records in DOT do not constitute an AURION-verified valuation or settled share transfer.",
                          })
                        }
                        className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                            <Layers className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {v.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground capitalize">
                              Venture · {v.sector} · {v.stage} ·{" "}
                              {v.lifecycle_status.replace(/_/g, " ")}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                    {myAssetListings.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setInspectIlliquid({
                            title: a.title,
                            category: a.asset_category.replace(/_/g, " "),
                            status: `${a.lifecycle_status.replace(/_/g, " ")} · ${a.verification_status.replace(/_/g, " ")}`,
                            owner: "DOT FINDR Asset Dossier",
                            detail: a.summary,
                            manageTo: "/findr",
                            verificationNote:
                              "Declared asset values remain unverified until independently attested through AURION.",
                          })
                        }
                        className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold">
                            <Building2 className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {a.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground capitalize">
                              {a.asset_category.replace(/_/g, " ")} ·{" "}
                              {a.lifecycle_status.replace(/_/g, " ")} ·{" "}
                              {a.verification_status.replace(/_/g, " ")}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Full Illiquid Asset Class Registry (10 Categories from Part E) */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-foreground">
                    Supported Illiquid Asset Classes
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    Listings managed via Build &amp; FINDR
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {ILLIQUID_ASSET_CLASSES.map((cls) => (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() =>
                        setInspectIlliquid({
                          title: cls.label,
                          category: "Illiquid Asset Class",
                          status: aurionPositions?.ok
                            ? "AURION Connected"
                            : "Awaiting AURION Registry",
                          owner: "AURION Canonical Asset Registry",
                          detail: cls.description,
                          manageTo: cls.id === "ventures" ? "/build" : "/findr",
                          verificationNote:
                            "Allocations, vesting schedules, and declared asset values are never treated as completed settlement or verified appraisals without AURION attestation.",
                        })
                      }
                      className="flex items-start justify-between gap-3 rounded-[20px] border border-border bg-card p-4 text-left transition-all hover:border-gold/40 hover:shadow-xs"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">{cls.label}</p>
                        <p className="text-xs text-muted-foreground">{cls.description}</p>
                      </div>
                      <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* DESTINATION 3: TRANSACT (Asset-Specific Operation Flows)            */}
      {/* =================================================================== */}
      {destination === "transact" && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Transact</h1>
            <p className="text-sm text-muted-foreground">
              Choose an operation and asset. Live DOT credit operations run immediately; AURION
              fiat/crypto execution activates only after verified custody integration.
            </p>
          </div>

          {/* Operation Selection Pills */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {TRANSACT_OPS.map((op) => {
              const active = selectedOp === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setSelectedOp(op.id)}
                  className={cn(
                    "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all",
                    active
                      ? "border-hero-ink bg-hero-ink text-hero-ink-foreground dark:border-primary dark:bg-primary dark:text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <op.icon className="size-3.5" />
                  <span>{op.label}</span>
                </button>
              );
            })}
          </div>

          {/* Asset Selector Strip */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Select Asset</Label>
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              {["DOT", ...supportedLiquidAssets.map((a) => a.symbol)].map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setSelectedTransactAsset(sym)}
                  className={cn(
                    "h-9 shrink-0 rounded-full border px-3.5 font-mono text-xs font-semibold transition-colors",
                    selectedTransactAsset === sym
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          {/* Asset-Specific Transaction Interface */}
          <div className="rounded-[24px] border border-border bg-card p-5 sm:p-6 space-y-4">
            {selectedTransactAsset === "DOT" && selectedOp === "deposit" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      Purchase DOT Platform Credits (NGN via Paystack)
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Non-cash platform credits priced server-side. Separate from AURION balances
                      and programme packages.
                    </p>
                  </div>
                  <StatusIndicator label="Live DOT Rail" tone="emerald" />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="tx-dot-qty">
                      Credit quantity (min {formatDot(minPurchaseDot)} DOT)
                    </Label>
                    <Input
                      id="tx-dot-qty"
                      type="number"
                      min={minPurchaseDot}
                      step={50}
                      value={amount}
                      onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))}
                      className="h-11 rounded-xl font-mono"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[200, 500, 1000, 2500].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setAmount(v)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs font-semibold tabular-nums",
                            amount === v
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border text-muted-foreground",
                          )}
                        >
                          {formatDot(v)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[18px] border border-border bg-surface-elevated/50 p-4 text-xs space-y-2">
                    <p className="font-semibold text-foreground">Live Server Quote</p>
                    {quoteQuery.isPending ? (
                      <p className="text-muted-foreground">Calculating…</p>
                    ) : quoteQuery.data?.ok ? (
                      <>
                        <Row
                          label="Unit price"
                          value={`$${quoteQuery.data.priceUsdPerDot} / DOT`}
                        />
                        <Row
                          label="Admin FX"
                          value={`₦${quoteQuery.data.ngnPerUsd.toLocaleString()} / USD`}
                        />
                        <Row
                          label="Paystack total"
                          value={formatNaira(quoteQuery.data.nairaAmount)}
                        />
                      </>
                    ) : (
                      <p className="text-gold">
                        {quoteQuery.data?.reason ||
                          "Checkout paused pending Paystack key & fresh FX rate."}
                      </p>
                    )}
                  </div>
                </div>

                <Button
                  className="h-11 rounded-full px-6"
                  onClick={handlePurchaseCredits}
                  disabled={busy || !quoteQuery.data?.ok || !quoteQuery.data?.configured}
                >
                  {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Review &amp; Proceed to Paystack
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            ) : selectedTransactAsset === "DOT" && selectedOp === "transfer" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      Internal DOT Credit Transfer Request
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Available balance: {formatDot(availableBalance)} DOT
                      {outgoingPendingHold > 0
                        ? ` (${formatDot(outgoingPendingHold)} DOT held for pending requests)`
                        : ""}{" "}
                      · Verified recipient &amp; finance review required.
                    </p>
                  </div>
                  <StatusIndicator label="Live Audited Flow" tone="emerald" />
                </div>
                <TransferDialog
                  balance={balance}
                  pendingHold={outgoingPendingHold}
                  myDotId={dotId}
                />
              </div>
            ) : selectedTransactAsset === "DOT" && selectedOp === "receive" ? (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-bold">Receive DOT Platform Credits</h2>
                <p className="text-xs text-muted-foreground">
                  Share your verified DOT Member ID with another verified DOT member to receive an
                  internal credit transfer request.
                </p>
                <div className="flex items-center justify-between rounded-[18px] border border-border bg-surface-elevated/50 p-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Your DOT Member ID</p>
                    <p className="font-mono text-lg font-bold text-foreground">{dotId || "—"}</p>
                  </div>
                  <Button variant="outline" size="sm" className="rounded-full" onClick={copyDotId}>
                    {copied ? (
                      <Check className="size-4 text-primary" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                    Copy ID
                  </Button>
                </div>
              </div>
            ) : selectedTransactAsset === "DOT" && selectedOp === "payment" ? (
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold">DOT Platform Utility Payments</h2>
                <p className="text-xs text-muted-foreground">
                  Use your non-cash DOT credits across supported platform utilities:
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    {
                      label: "AVA Reassessment",
                      to: "/vantage",
                      meta: "100 DOT after 2 free runs",
                    },
                    { label: "BUILD Spotlight", to: "/spotlight", meta: "Ecosystem visibility" },
                    { label: "Founder Sessions", to: "/sessions", meta: "Workshop registrations" },
                    { label: "BUILD Work", to: "/work", meta: "Builder & operator services" },
                    { label: "BUILD Store", to: "/store", meta: "Templates & founder toolkits" },
                  ].map((u) => (
                    <Link
                      key={u.to}
                      to={u.to}
                      className="rounded-[16px] border border-border bg-surface-elevated/50 p-3.5 transition-colors hover:border-primary/40"
                    >
                      <p className="text-sm font-semibold text-foreground">{u.label}</p>
                      <p className="text-xs text-muted-foreground">{u.meta}</p>
                    </Link>
                  ))}
                </div>
              </div>
            ) : selectedTransactAsset === "DOT" && selectedOp === "withdraw" ? (
              <div className="flex items-start gap-3 rounded-[18px] border border-gold/30 bg-gold/8 p-4 text-xs">
                <Lock className="mt-0.5 size-4 shrink-0 text-gold" />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">
                    Non-cash DOT platform credits cannot be withdrawn as money
                  </p>
                  <p className="text-muted-foreground">
                    DOT credits are strictly platform utility credits. Fiat and cryptocurrency
                    withdrawals belong exclusively to verified AURION rails.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-[18px] border border-gold/30 bg-gold/8 p-4 text-xs">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-gold" />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">
                    {selectedOp.toUpperCase()} for {selectedTransactAsset} — Available once AURION
                    is connected
                  </p>
                  <p className="text-muted-foreground">
                    {selectedOp === "convert"
                      ? "Asset conversion operates through AURION settlement liquidity once enabled for your account."
                      : "Fiat and digital asset custody, deposits, conversions, and payouts are provided by AURION once activated in your region."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* DESTINATION 4: VAULT (Protected Asset-Locking Workspace)            */}
      {/* =================================================================== */}
      {destination === "vault" && (
        <div className="space-y-5">
          <ObsidianCommandHero
            eyebrow={
              <span className="inline-flex items-center gap-1.5">
                <Vault className="size-3.5 text-gold" />
                <span>BUILD VAULT · Protected Asset-Locking Workspace</span>
              </span>
            }
            badge={
              <span className="rounded-full border border-gold/35 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                Custody Verification Required
              </span>
            }
          >
            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold text-hero-ink-foreground">
                Protected Vault
              </h1>
              <p className="max-w-xl text-sm text-hero-ink-muted">
                Designed for time-locked reserves, milestone vesting schedules, and multi-signatory
                asset protection governed by AURION custody and smart-contract verification.
              </p>
            </div>
          </ObsidianCommandHero>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[22px] border border-border bg-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-base font-bold">Active Account Safeguards</p>
                <StatusIndicator label="Active Now" tone="emerald" />
              </div>
              <div className="divide-y divide-border text-xs">
                {[
                  { label: "Append-Only Credit Ledger", val: "Immutable transaction log" },
                  { label: "Peer Transfer Review Gate", val: "Finance-admin approval & hold" },
                  { label: "Account Freeze Protection", val: "Blocks debits & checkout" },
                  { label: "Custody Key Isolation", val: "No private keys stored in BUILD" },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <span className="font-medium text-foreground">{s.label}</span>
                    <span className="text-muted-foreground">{s.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[22px] border border-border bg-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-base font-bold">AURION Vault Protection</p>
                <StatusIndicator
                  label={aurionConnected ? "Connected" : "Activation Pending"}
                  tone={aurionConnected ? "emerald" : "gold"}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Protected asset-locking, vesting schedules, and multi-signatory custody controls
                activate once AURION vault services are connected for your account.
              </p>
              <div className="space-y-2 text-xs">
                {[
                  {
                    icon: Lock,
                    title: "Time-Locked Reserves",
                    desc: "Fixed-term asset locks for BTC, ETH, USDT, or AVX.",
                  },
                  {
                    icon: KeyRound,
                    title: "Multi-Signatory Approval",
                    desc: "Co-founder or institutional threshold release.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Allocation & Vesting Vaults",
                    desc: "Synced directly from AURION vesting schedules.",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3"
                  >
                    <item.icon className="mt-0.5 size-4 shrink-0 text-gold" />
                    <div>
                      <p className="font-semibold text-foreground">{item.title}</p>
                      <p className="text-muted-foreground">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* DESTINATION 5: ACTIVITY (Requests / Pending / Completed Settlement) */}
      {/* =================================================================== */}
      {destination === "activity" && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Activity
              </h1>
              <p className="text-sm text-muted-foreground">
                Authoritative separation between unexecuted requests, pending operations, and
                completed ledger settlement.
              </p>
            </div>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "requests", label: `Transfers (${transferRequests.length})` },
                  { id: "pending", label: `Pending (${pendingTransfers.length})` },
                  { id: "payments", label: `Payments (${myPayments.length})` },
                  { id: "settled", label: `Settled (${transactions.length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActivityFilter(f.id)}
                  className={cn(
                    "h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                    activityFilter === f.id
                      ? "border-hero-ink bg-hero-ink text-hero-ink-foreground dark:border-primary dark:bg-primary dark:text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Requests & Pending Operations Section */}
          {(activityFilter === "all" ||
            activityFilter === "requests" ||
            activityFilter === "pending") && (
            <section className="space-y-2.5">
              <h2 className="font-display text-sm font-bold text-foreground">
                {activityFilter === "pending"
                  ? "Pending Transfer Requests"
                  : "Transfer Requests (Pending & Reviewed)"}
              </h2>
              {(() => {
                const rows = activityFilter === "pending" ? pendingTransfers : transferRequests;
                if (rows.length === 0) {
                  return (
                    <div className="rounded-[20px] border border-border bg-card p-6 text-center text-xs text-muted-foreground">
                      No transfer requests in this state.
                    </div>
                  );
                }
                return (
                  <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-card">
                    {rows.map((req) => {
                      const isSender = req.sender_id === user?.id;
                      return (
                        <div
                          key={req.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-4"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold tabular-nums">
                                {isSender ? "Outgoing Request" : "Incoming Request"} ·{" "}
                                {formatDot(Number(req.amount))} DOT
                              </p>
                              <StatusIndicator
                                label={req.status}
                                tone={
                                  req.status === "approved"
                                    ? "emerald"
                                    : req.status === "pending"
                                      ? "gold"
                                      : "destructive"
                                }
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {req.note || "DOT credit transfer request"} ·{" "}
                              {new Date(req.created_at).toLocaleString()}
                            </p>
                          </div>
                          {isSender && req.status === "pending" && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 rounded-full text-destructive hover:text-destructive"
                              disabled={cancelTransferMutation.isPending}
                              onClick={() => cancelTransferMutation.mutate(req.id)}
                            >
                              <XCircle className="size-3.5" />
                              Cancel
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </section>
          )}

          {/* Paystack Checkout & Payment Attempts Section */}
          {(activityFilter === "all" || activityFilter === "payments") && (
            <section className="space-y-2.5">
              <h2 className="font-display text-sm font-bold text-foreground">
                Credit Purchase Payments (Paystack)
              </h2>
              {myPayments.length === 0 ? (
                <div className="rounded-[20px] border border-border bg-card p-6 text-center text-xs text-muted-foreground">
                  No Paystack credit purchase attempts yet.
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-card">
                  {myPayments.map((p) => {
                    const isCredited = Boolean(p.credited_at);
                    const statusLabel = isCredited ? "credited" : p.status;
                    return (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold tabular-nums">
                              {formatDot(Number(p.dot_amount))} DOT ·{" "}
                              {formatNaira(Number(p.naira_amount))}
                            </p>
                            <StatusIndicator
                              label={statusLabel}
                              tone={
                                isCredited
                                  ? "emerald"
                                  : p.status === "pending"
                                    ? "gold"
                                    : "destructive"
                              }
                            />
                          </div>
                          <p className="break-all font-mono text-[11px] text-muted-foreground">
                            {p.reference} · {new Date(p.created_at).toLocaleString()}
                          </p>
                        </div>
                        {!isCredited && p.status === "pending" && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 rounded-full text-xs"
                            disabled={verifying}
                            onClick={() => void runPaystackVerify(p.reference)}
                          >
                            <RefreshCw className="mr-1 size-3" />
                            Check status
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Completed Settlement Section */}
          {(activityFilter === "all" || activityFilter === "settled") && (
            <section className="space-y-2.5">
              <h2 className="font-display text-sm font-bold text-foreground">
                Completed Settlement (DOT Credit Ledger)
              </h2>
              {transactions.length === 0 ? (
                <div className="rounded-[20px] border border-border bg-card p-6 text-center text-xs text-muted-foreground">
                  No settled ledger transactions yet.
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-card">
                  {transactions.map((t) => {
                    const positive = Number(t.amount) >= 0;
                    const label = t.type === "Deposit" ? "DOT Credit Purchase" : t.type;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTx(t)}
                        className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-muted/40"
                      >
                        <span
                          className={cn(
                            "flex size-10 shrink-0 items-center justify-center rounded-full",
                            positive ? "bg-primary/12 text-primary" : "bg-muted text-foreground",
                          )}
                        >
                          {positive ? (
                            <ArrowDownLeft className="size-4" />
                          ) : (
                            <ArrowUpRight className="size-4" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {t.description || label}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {label} · {new Date(t.created_at).toLocaleString()}
                          </p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p
                            className={cn(
                              "font-display text-sm font-bold",
                              positive ? "text-primary" : "text-foreground",
                            )}
                          >
                            {positive ? "+" : ""}
                            {formatDot(Number(t.amount))} DOT
                          </p>
                          <p className="text-[11px] text-primary">Settled</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* LIQUID ASSET DETAIL MODAL */}
      <Dialog open={inspectLiquid !== null} onOpenChange={(o) => !o && setInspectLiquid(null)}>
        <DialogContent className="max-w-md rounded-[24px]">
          {inspectLiquid && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-lg font-bold">
                  {inspectLiquid.name} ({inspectLiquid.symbol})
                </DialogTitle>
                <DialogDescription>
                  Liquid Asset · Network: {inspectLiquid.network} · Owner: AURION
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 rounded-[16px] border border-border bg-surface-elevated/50 p-4 text-xs">
                <Row label="Liquidity Class" value="Liquid" />
                <Row
                  label="Custody Model"
                  value={
                    inspectLiquid.custodyModel === "external_wallet_non_custodial_pending"
                      ? "External wallet (non-custodial)"
                      : aurionConnected
                        ? "AURION Managed Rail"
                        : "AURION Activation Pending"
                  }
                />
                <Row
                  label="Deposits & Tracking"
                  value={aurionConnected ? "Active via AURION" : "Available on AURION launch"}
                />
                <Row
                  label="Withdrawals & Transfers"
                  value={aurionConnected ? "Active via AURION" : "Available on AURION launch"}
                />
                <Row
                  label="Conversions"
                  value={aurionConnected ? "Active via AURION" : "Available on AURION launch"}
                />
              </div>
              <DialogFooter className="gap-2">
                <Button
                  variant="default"
                  className="rounded-full"
                  onClick={() => {
                    const sym = inspectLiquid.symbol;
                    setInspectLiquid(null);
                    setSelectedTransactAsset(sym);
                    setDestination("transact");
                  }}
                >
                  Open in Transact
                </Button>
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setInspectLiquid(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ILLIQUID ASSET DETAIL MODAL (No Listings tab in Wallet — exposes clean dossier/sale link) */}
      <Dialog open={inspectIlliquid !== null} onOpenChange={(o) => !o && setInspectIlliquid(null)}>
        <DialogContent className="max-w-md rounded-[24px]">
          {inspectIlliquid && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-lg font-bold">
                  {inspectIlliquid.title}
                </DialogTitle>
                <DialogDescription className="capitalize">
                  {inspectIlliquid.category} · {inspectIlliquid.status}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-xs">
                <p className="text-muted-foreground">{inspectIlliquid.detail}</p>
                <div className="rounded-[14px] border border-border bg-surface-elevated/50 p-3.5 space-y-1.5">
                  <Row label="System of Record" value={inspectIlliquid.owner} />
                  <Row label="Liquidity Class" value="Illiquid Holding" />
                </div>
                <p className="rounded-[12px] border border-gold/25 bg-gold/8 p-3 text-foreground">
                  {inspectIlliquid.verificationNote}
                </p>
              </div>
              <DialogFooter className="gap-2">
                {inspectIlliquid.manageTo && (
                  <Button variant="default" className="rounded-full" asChild>
                    <Link to={inspectIlliquid.manageTo}>Manage Dossier / Listing</Link>
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setInspectIlliquid(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* QUICK TOP-UP DIALOG (From Overview) */}
      <Dialog open={showTopUpDialog} onOpenChange={setShowTopUpDialog}>
        <DialogContent className="max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-display">Purchase DOT Platform Credits</DialogTitle>
            <DialogDescription>
              Non-cash utility credits priced server-side via Paystack (NGN).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              type="number"
              min={minPurchaseDot}
              step={50}
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))}
              className="h-11 rounded-xl font-mono"
            />
            <div className="rounded-[14px] border border-border bg-surface-elevated/50 p-3.5 text-xs space-y-1.5">
              {quoteQuery.data?.ok ? (
                <>
                  <Row label="Unit price" value={`$${quoteQuery.data.priceUsdPerDot} / DOT`} />
                  <Row label="Paystack total" value={formatNaira(quoteQuery.data.nairaAmount)} />
                </>
              ) : (
                <p className="text-gold">
                  {quoteQuery.data?.reason ||
                    "Checkout paused until server Paystack keys & FX rate are configured."}
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              className="w-full rounded-full"
              onClick={handlePurchaseCredits}
              disabled={busy || !quoteQuery.data?.ok || !quoteQuery.data?.configured}
            >
              {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
              Continue to Paystack
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* TRANSACTION SETTLEMENT RECEIPT MODAL */}
      <Dialog open={selectedTx !== null} onOpenChange={(o) => !o && setSelectedTx(null)}>
        <DialogContent className="max-w-md rounded-[24px]">
          {selectedTx && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display">Settlement Record</DialogTitle>
                <DialogDescription>DOT Non-Cash Credit Ledger</DialogDescription>
              </DialogHeader>
              <div className="space-y-2 rounded-[16px] border border-border bg-surface-elevated/50 p-4 text-xs">
                <Row
                  label="Amount"
                  value={`${Number(selectedTx.amount) >= 0 ? "+" : ""}${formatDot(Number(selectedTx.amount))} DOT`}
                />
                <Row
                  label="Type"
                  value={selectedTx.type === "Deposit" ? "DOT Credit Purchase" : selectedTx.type}
                />
                <Row label="Description" value={selectedTx.description || "—"} />
                <Row label="Timestamp" value={new Date(selectedTx.created_at).toLocaleString()} />
                <Row label="Record ID" value={selectedTx.id} mono />
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  className="w-full rounded-full"
                  onClick={() => setSelectedTx(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* VERIFIED PAYSTACK RECEIPT */}
      <Dialog open={!!receipt} onOpenChange={(o) => !o && setReceipt(null)}>
        <DialogContent className="max-w-md rounded-[24px]">
          <DialogHeader>
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/12">
              <CheckCircle2 className="size-6 text-primary" />
            </div>
            <DialogTitle className="text-center font-display">DOT Credits Settled</DialogTitle>
          </DialogHeader>
          {receipt && (
            <div className="space-y-2 rounded-[16px] border border-border bg-surface-elevated/50 p-4 text-xs">
              <Row label="Credits added" value={`${formatDot(receipt.dot)} DOT`} />
              <Row label="Amount paid" value={formatNaira(receipt.naira)} />
              <Row label="Reference" value={receipt.reference} mono />
            </div>
          )}
          <DialogFooter>
            <Button className="w-full rounded-full" onClick={() => setReceipt(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </WalletShell>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span
        className={cn(
          "min-w-0 break-words text-right font-medium text-foreground",
          mono && "break-all font-mono text-[11px]",
        )}
      >
        {value}
      </span>
    </div>
  );
}
