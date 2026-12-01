/**
 * Typed domain contracts for AURION integration boundaries (Phase 1 stub).
 *
 * Architectural invariants:
 * - AURION (`1520b79a-7246-4df9-97ed-696c6324db6b`) is the canonical financial system of record.
 * - DOT never invents balances, exchange rates, token prices, offerings, or settlement states.
 * - Non-cash DOT credits are structurally separated from financial assets.
 */

export type AurionTransactionStatus =
  | "pending"
  | "confirmed"
  | "failed"
  | "reversed";

export type AurionKycStatus =
  | "not_started"
  | "pending"
  | "verified"
  | "rejected"
  | "expired";

export interface AurionWalletSnapshot {
  source: "aurion";
  aurionUserId: string;
  reconciledAt: string;
  assets: {
    symbol: string;
    availableBalance: string;
    lockedBalance: string;
    verified: boolean;
  }[];
  /** Clearly separated non-cash credit balance if reconciled with AURION */
  dotCreditsBalance: string | null;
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
