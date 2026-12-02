import { evaluateAurionConfig, type AurionConfigStatus } from "./config";
import {
  AURION_SUPPORTED_ASSETS,
  type AurionAdapterResult,
  type AurionAssetPosition,
  type AurionDossierReference,
  type AurionInvestorEligibility,
  type AurionPublishedOfferingRef,
  type AurionSupportedAssetSpec,
  type AurionWalletSnapshot,
} from "./contracts";

export interface AurionServerAdapter {
  getConfigStatus(): AurionConfigStatus;
  getSupportedAssetCatalog(): readonly AurionSupportedAssetSpec[];
  getWalletSnapshot(dotUserId: string): Promise<AurionAdapterResult<AurionWalletSnapshot>>;
  getInvestorPositions(dotUserId: string): Promise<AurionAdapterResult<AurionAssetPosition[]>>;
  getInvestorEligibility(dotUserId: string): Promise<AurionAdapterResult<AurionInvestorEligibility>>;
  getPublishedOfferingForVenture(
    ventureId: string,
  ): Promise<AurionAdapterResult<AurionPublishedOfferingRef | null>>;
  getDossierReference(
    listingType: "venture" | "asset",
    listingId: string,
  ): Promise<AurionAdapterResult<AurionDossierReference | null>>;
}

/**
 * Feature-flagged AURION server adapter.
 *
 * Strictly fails closed without making network calls to unverified endpoints,
 * simulating blockchain transactions, or returning synthetic balances, deposit
 * addresses, offerings, or KYC approvals.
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
        message: "AURION live financial rails are awaiting Phase 3 endpoint verification.",
      };
    }
    if (status.state === "configured_awaiting_contract") {
      return {
        ok: false,
        reason: "contract_unverified",
        message: "AURION API & custody endpoints must be verified before live balances or transfers can run.",
      };
    }
    return {
      ok: false,
      reason: "not_configured",
      message: "AURION server credentials are not configured in this environment.",
    };
  }

  return {
    getConfigStatus() {
      return evaluateAurionConfig(env, anyEnabled);
    },

    getSupportedAssetCatalog() {
      return AURION_SUPPORTED_ASSETS;
    },

    async getWalletSnapshot(_dotUserId: string) {
      return failClosed(options.walletEnabled);
    },

    async getInvestorPositions(_dotUserId: string) {
      return failClosed(options.investorEnabled || options.walletEnabled);
    },

    async getInvestorEligibility(_dotUserId: string) {
      return failClosed(options.investorEnabled);
    },

    async getPublishedOfferingForVenture(_ventureId: string) {
      return failClosed(options.investorEnabled);
    },

    async getDossierReference(_listingType: "venture" | "asset", _listingId: string) {
      return failClosed(anyEnabled);
    },
  };
}
