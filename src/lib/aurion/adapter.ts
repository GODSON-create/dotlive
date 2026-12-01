import { evaluateAurionConfig, type AurionConfigStatus } from "./config";
import type {
  AurionAdapterResult,
  AurionInvestorEligibility,
  AurionPublishedOfferingRef,
  AurionWalletSnapshot,
} from "./contracts";

export interface AurionServerAdapter {
  getConfigStatus(): AurionConfigStatus;
  getWalletSnapshot(dotUserId: string): Promise<AurionAdapterResult<AurionWalletSnapshot>>;
  getInvestorEligibility(dotUserId: string): Promise<AurionAdapterResult<AurionInvestorEligibility>>;
  getPublishedOfferingForVenture(
    ventureId: string,
  ): Promise<AurionAdapterResult<AurionPublishedOfferingRef | null>>;
}

/**
 * Feature-flagged AURION server adapter (Phase 1).
 *
 * Strictly fails closed without making network calls to unverified endpoints or
 * returning synthetic balances, offerings, or KYC approvals.
 */
export function createAurionServerAdapter(
  env: Record<string, string | undefined>,
  options: { walletEnabled: boolean; investorEnabled: boolean },
): AurionServerAdapter {
  const anyEnabled = options.walletEnabled || options.investorEnabled;

  function failClosed(featureEnabled: boolean): {
    ok: false;
    reason: "disabled" | "not_configured" | "contract_unverified";
    message: string;
  } {
    const status = evaluateAurionConfig(env, featureEnabled);
    if (status.state === "disabled") {
      return {
        ok: false,
        reason: "disabled",
        message: "AURION integration is not enabled yet.",
      };
    }
    if (status.state === "configured_awaiting_contract") {
      return {
        ok: false,
        reason: "contract_unverified",
        message: "AURION API endpoints must be verified in Phase 3 before live financial queries can run.",
      };
    }
    return {
      ok: false,
      reason: "not_configured",
      message: "AURION server credentials are not configured.",
    };
  }

  return {
    getConfigStatus() {
      return evaluateAurionConfig(env, anyEnabled);
    },

    async getWalletSnapshot(_dotUserId: string) {
      return failClosed(options.walletEnabled);
    },

    async getInvestorEligibility(_dotUserId: string) {
      return failClosed(options.investorEnabled);
    },

    async getPublishedOfferingForVenture(_ventureId: string) {
      return failClosed(options.investorEnabled);
    },
  };
}
