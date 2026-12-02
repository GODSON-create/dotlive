import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATEGORY_DOSSIER_FIELDS,
  FINDR_ASSET_CATEGORIES,
  createAssetListingSchema,
  evaluateVentureDossierReadiness,
} from "./findr";
import { AURION_SUPPORTED_ASSETS } from "./aurion/contracts";
import { createAurionServerAdapter } from "./aurion/adapter";

describe("Phase 2 Transformation — Venture Dossier Readiness", () => {
  it("computes incremental readiness and identifies the exact next action", () => {
    const empty = evaluateVentureDossierReadiness({
      venture: { name: "Kora Grid" },
      membersCount: 0,
      metricsCount: 0,
      documentsCount: 0,
      milestonesCount: 0,
      hasAvaAssessment: false,
    });
    expect(empty.completedCount).toBe(0);
    expect(empty.percent).toBe(0);
    expect(empty.nextAction?.id).toBe("identity");

    const full = evaluateVentureDossierReadiness({
      venture: {
        name: "Kora Grid",
        tagline: "Commercial solar microgrids for agro-processing hubs",
        description:
          "Kora Grid deploys and operates modular commercial solar microgrids across peri-urban agro-processing clusters with metered off-take agreements.",
        sector: "CleanTech",
        country: "Nigeria",
        business_model: "Energy-as-a-Service PPA",
      },
      membersCount: 2,
      metricsCount: 3,
      documentsCount: 2,
      milestonesCount: 4,
      hasAvaAssessment: true,
    });
    expect(full.completedCount).toBe(full.totalCount);
    expect(full.percent).toBe(100);
    expect(full.nextAction).toBeNull();
  });
});

describe("Phase 2 Transformation — Dual-Category FINDR & Category-Specific Dossiers", () => {
  it("defines tailored dossier field schemas for every asset category (never one generic form)", () => {
    for (const cat of FINDR_ASSET_CATEGORIES) {
      const fields = CATEGORY_DOSSIER_FIELDS[cat];
      expect(fields.length).toBeGreaterThanOrEqual(3);
    }
    const realEstateKeys = CATEGORY_DOSSIER_FIELDS.real_estate.map((f) => f.key);
    const ipKeys = CATEGORY_DOSSIER_FIELDS.intellectual_property.map((f) => f.key);
    expect(realEstateKeys).toContain("title_type");
    expect(realEstateKeys).toContain("survey_plan_ref");
    expect(ipKeys).toContain("registration_number");
    expect(ipKeys).toContain("licensing_rights");
  });

  it("validates structured asset listing input cleanly", () => {
    const parsed = createAssetListingSchema.parse({
      title: "Titled Logistics Yard — Ogun State",
      assetCategory: "real_estate",
      listingIntent: "investment",
      summary: "5,000 sqm fenced industrial yard with Certificate of Occupancy and highway access.",
      locationCountry: "Nigeria",
      locationCity: "Ogun",
      askingAmountUsd: 420000,
      dossierPayload: { property_type: "Industrial Land", title_type: "C of O" },
    });
    expect(parsed.assetCategory).toBe("real_estate");
    expect(parsed.askingAmountUsd).toBe(420000);
  });
});

describe("Phase 2 Transformation — AURION Multi-Asset Adapter Fail-Closed Invariants", () => {
  it("lists fiat + BTC/ETH/USDT/USDC/AVX rails with every unverified capability strictly locked", async () => {
    const symbols = AURION_SUPPORTED_ASSETS.map((a) => a.symbol);
    expect(symbols).toEqual(expect.arrayContaining(["USD", "NGN", "BTC", "ETH", "USDT", "AVX"]));

    for (const asset of AURION_SUPPORTED_ASSETS) {
      expect(asset.capabilities.deposit).toBe(false);
      expect(asset.capabilities.withdraw).toBe(false);
      expect(asset.capabilities.addressGeneration).toBe(false);
    }

    const adapter = createAurionServerAdapter({}, { walletEnabled: false, investorEnabled: false });
    const walletRes = await adapter.getWalletSnapshot("user-1");
    const posRes = await adapter.getInvestorPositions("user-1");
    const dossierRes = await adapter.getDossierReference("asset", "asset-1");

    expect(walletRes.ok).toBe(false);
    expect(posRes.ok).toBe(false);
    expect(dossierRes.ok).toBe(false);
  });
});

describe("P0 Security Migration 0010 — SQL Invariants", () => {
  const sql = readFileSync(
    resolve(process.cwd(), "drizzle/migrations/0010_security_hardening_and_findr_assets.sql"),
    "utf8",
  );

  it("closes critical RBAC, negative-fee minting, Spotlight bypass, and post-delivery refund flaws", () => {
    expect(sql).toContain("ur.role IN ('admin'::public.app_role, 'super_admin'::public.app_role)");
    expect(sql).toContain('DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles');
    expect(sql).toContain("IF _fee IS NULL OR _fee <= 0 THEN");
    expect(sql).toContain('DROP POLICY IF EXISTS "Users delete own assessments" ON public.assessments');
    expect(sql).toContain("CREATE TRIGGER trg_protect_founder_ava_scores");
    expect(sql).toContain('DROP POLICY IF EXISTS "Users insert own pending spotlight campaigns"');
    expect(sql).toContain("_canonical_cost := 200000;");
    expect(sql).toContain("IF _order.status = 'delivered' AND _order.client_id = _uid");
  });

  it("enables RLS on all new Phase 2 tables", () => {
    for (const tbl of [
      "public.venture_milestones",
      "public.findr_asset_listings",
      "public.findr_watchlist",
      "public.findr_enquiries",
      "public.notifications",
    ]) {
      expect(sql).toContain(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY;`);
    }
  });
});
