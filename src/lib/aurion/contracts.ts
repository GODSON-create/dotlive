/**
 * Typed domain contracts for AURION integration boundaries (Phase 2/3).
 *
 * Architectural invariants:
 * - AURION (`1520b79a-7246-4df9-97ed-696c6324db6b`) is the canonical financial, custody,
 *   asset-registry, and investment system of record.
 * - DOT never creates an independent financial ledger, never fabricates balances or rates,
 *   never simulates blockchain transactions, and never presents unverified deposit/withdrawal
 *   operations as live.
 * - Four-way financial separation is strictly enforced across UI and API layers:
 *   1. Fiat Cash Balances (AURION)
 *   2. Cryptocurrency Balances: BTC, ETH, ERC-20, USDT/stablecoins, AVX (AURION)
 *   3. Non-Cash DOT Platform Credits (DOT ledger, non-withdrawable)
 *   4. Investment & Asset Positions (AURION)
 */

export type AurionTransactionStatus =
  | "pending"
  | "confirming"
  | "confirmed"
  | "failed"
  | "reversed";

export type AurionKycStatus =
  | "not_started"
  | "pending"
  | "verified"
  | "rejected"
  | "expired";

export type AurionAssetBucket = "fiat" | "crypto" | "investment_position";

export type AurionCryptoNetwork =
  | "Bitcoin"
  | "Ethereum"
  | "Ethereum (ERC-20)"
  | "TRON / Ethereum"
  | "AURION / AVX Network"
  | "Fiat Rail";

export interface AurionSupportedAssetSpec {
  symbol: "NGN" | "USD" | "EUR" | "GBP" | "BTC" | "ETH" | "USDT" | "USDC" | "AVX";
  name: string;
  bucket: "fiat" | "crypto";
  liquidity: "liquid";
  network: AurionCryptoNetwork;
  decimals: number;
  custodyModel: "aurion_custody_pending_contract" | "external_wallet_non_custodial_pending";
  capabilities: {
    deposit: boolean;
    withdraw: boolean;
    send: boolean;
    receive: boolean;
    convert: boolean;
    addressGeneration: boolean;
  };
}

export const ILLIQUID_ASSET_CLASSES = [
  { id: "ventures", label: "Ventures", description: "Founding equity & operating venture records from DOT Build." },
  { id: "equity", label: "Private Equity & Shares", description: "Cap-table holdings, SAFEs, and private company shares." },
  { id: "stocks", label: "Public & Structured Stocks", description: "Regulated securities & listed holdings via AURION." },
  { id: "land", label: "Land", description: "Titled land parcels backed by survey and registry dossiers." },
  { id: "real_estate", label: "Real Estate", description: "Commercial, residential, and industrial properties." },
  { id: "intellectual_property", label: "Intellectual Property", description: "Patents, trademarks, copyrights, and licensable IP." },
  { id: "equipment", label: "Equipment", description: "Industrial machinery, energy hardware, and commercial fleets." },
  { id: "infrastructure", label: "Infrastructure", description: "Energy microgrids, cold-chain hubs, and physical rails." },
  { id: "loans_receivable", label: "Loans Receivable", description: "Structured credit notes and debt obligations." },
  { id: "other_ownership", label: "Other Ownership Interests", description: "Transferable licences, royalties, and structured interests." },
] as const;

export type IlliquidAssetClassId = (typeof ILLIQUID_ASSET_CLASSES)[number]["id"];

/**
 * Canonical catalog of target AURION liquid multi-asset rails shown truthfully in DOT Wallet.
 * Every unverified capability remains strictly `false` until live AURION custody,
 * Polygon/BTC/ETH network, deposit monitoring, withdrawal signing, and conversion APIs
 * are verified and tested.
 */
export const AURION_SUPPORTED_ASSETS: readonly AurionSupportedAssetSpec[] = [
  {
    symbol: "NGN",
    name: "Nigerian Naira",
    bucket: "fiat",
    liquidity: "liquid",
    network: "Fiat Rail",
    decimals: 2,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "USD",
    name: "US Dollar",
    bucket: "fiat",
    liquidity: "liquid",
    network: "Fiat Rail",
    decimals: 2,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "EUR",
    name: "Euro",
    bucket: "fiat",
    liquidity: "liquid",
    network: "Fiat Rail",
    decimals: 2,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "GBP",
    name: "British Pound",
    bucket: "fiat",
    liquidity: "liquid",
    network: "Fiat Rail",
    decimals: 2,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "BTC",
    name: "Bitcoin",
    bucket: "crypto",
    liquidity: "liquid",
    network: "Bitcoin",
    decimals: 8,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    bucket: "crypto",
    liquidity: "liquid",
    network: "Ethereum",
    decimals: 6,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    bucket: "crypto",
    liquidity: "liquid",
    network: "Ethereum (ERC-20)",
    decimals: 2,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    bucket: "crypto",
    liquidity: "liquid",
    network: "Ethereum (ERC-20)",
    decimals: 2,
    custodyModel: "aurion_custody_pending_contract",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
  {
    symbol: "AVX",
    name: "AURION AVX",
    bucket: "crypto",
    liquidity: "liquid",
    network: "AURION / AVX Network",
    decimals: 4,
    custodyModel: "external_wallet_non_custodial_pending",
    capabilities: { deposit: false, withdraw: false, send: false, receive: false, convert: false, addressGeneration: false },
  },
] as const;

export interface AurionWalletAssetBalance {
  symbol: string;
  name: string;
  bucket: "fiat" | "crypto";
  network: string;
  availableBalance: string;
  lockedBalance: string;
  pendingBalance: string;
  usdValue: string | null;
  depositAddress: string | null;
  verified: boolean;
}

export interface AurionAssetPosition {
  positionId: string;
  assetId: string;
  title: string;
  category: AurionDossierCategory;
  instrumentType: string;
  unitsHeld: string;
  vestedUnits: string | null;
  costBasisUsd: string | null;
  status: "active" | "vesting" | "pending_settlement" | "closed";
  blockchainRef: string | null;
}

export interface AurionWalletSnapshot {
  source: "aurion";
  aurionUserId: string;
  reconciledAt: string;
  totalPortfolioUsd: string | null;
  assets: AurionWalletAssetBalance[];
  positions: AurionAssetPosition[];
  /** Clearly separated non-cash credit balance if reconciled with AURION */
  dotCreditsBalance: string | null;
}

export type AurionDossierCategory =
  | "venture"
  | "real_estate"
  | "intellectual_property"
  | "equipment"
  | "infrastructure"
  | "licence"
  | "tokenized_asset"
  | "other";

export type AurionVerificationState =
  | "unverified"
  | "dossier_submitted"
  | "dot_reviewed"
  | "aurion_verified";

export interface AurionDossierReference {
  aurionAssetId: string | null;
  aurionDossierId: string | null;
  verificationState: AurionVerificationState;
  blockchainAnchorHash: string | null;
  lastAuditedAt: string | null;
}

export interface AurionPublishedOfferingRef {
  offeringId: string;
  ventureId: string;
  issuerName: string;
  status: "published" | "closed" | "paused";
  instrumentType: string;
  targetRaiseUsd: string | null;
  minCommitmentUsd: string | null;
  publishedAt: string;
}

export interface AurionInvestorEligibility {
  aurionUserId: string;
  kycStatus: AurionKycStatus;
  eligibleToParticipate: boolean;
  updatedAt: string;
}

export type AurionAdapterResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      reason: "disabled" | "not_configured" | "contract_unverified" | "unavailable";
      message: string;
    };
