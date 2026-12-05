import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APPROVAL_REQUIRED_ROLES, JOURNEY_STAGES, SELF_ASSIGNABLE_ROLES } from "./constants";
import { resolveSelfAssignableRoleUpdate } from "./user.functions";
import { DEFAULT_FEATURE_FLAGS, resolveFeatureFlags } from "./feature-flags";
import { AURION_PROJECT_REFERENCE, evaluateAurionConfig } from "./aurion/config";
import { createAurionServerAdapter } from "./aurion/adapter";

describe("SEC-01 role self-assignment security", () => {
  it("excludes investor, capital_partner, moderator, admin, and super_admin from self-assignment", () => {
    for (const protectedRole of [
      "investor",
      "capital_partner",
      "moderator",
      "admin",
      "super_admin",
    ] as const) {
      expect(SELF_ASSIGNABLE_ROLES).not.toContain(protectedRole);
    }
    expect(APPROVAL_REQUIRED_ROLES).toEqual(["investor", "capital_partner"]);
  });

  it("blocks attempts to self-assign investor, capital_partner, or admin roles", () => {
    expect(resolveSelfAssignableRoleUpdate(["founder"], ["founder", "investor"]).ok).toBe(false);
    expect(resolveSelfAssignableRoleUpdate(["founder"], ["capital_partner"]).ok).toBe(false);
    expect(resolveSelfAssignableRoleUpdate(["founder"], ["admin"]).ok).toBe(false);
    expect(resolveSelfAssignableRoleUpdate(["founder"], ["super_admin"]).ok).toBe(false);
  });

  it("preserves existing protected grants (investor, moderator, admin) while updating self-assignable roles", () => {
    const res = resolveSelfAssignableRoleUpdate(["founder", "investor", "moderator"], ["builder"]);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.selfAssignable).toEqual(["builder"]);
      expect(res.finalRoles).toEqual(["builder", "investor", "moderator"]);
    }
  });
});

describe("DOT Learn removal & progression integrity", () => {
  it("removes Learn from visible founder progression stages", () => {
    expect(JOURNEY_STAGES).not.toContain("Learn");
    expect(JOURNEY_STAGES).toContain("Build");
  });
});

describe("Feature flags & AURION fail-closed adapter", () => {
  it("defaults incomplete cross-system modules to false and honors env overrides", () => {
    expect(DEFAULT_FEATURE_FLAGS.venture_registry_enabled).toBe(true);
    expect(DEFAULT_FEATURE_FLAGS.findr_enabled).toBe(false);
    expect(DEFAULT_FEATURE_FLAGS.aurion_wallet_enabled).toBe(false);
    expect(DEFAULT_FEATURE_FLAGS.aurion_investor_enabled).toBe(false);
    expect(DEFAULT_FEATURE_FLAGS.capital_partners_enabled).toBe(false);
    expect(DEFAULT_FEATURE_FLAGS.ping_inbox_enabled).toBe(false);
    expect(DEFAULT_FEATURE_FLAGS.ping_live_calls_enabled).toBe(false);

    const flags = resolveFeatureFlags([{ key: "findr_enabled", enabled: true }], {
      DOT_FLAG_FINDR: "false",
      DOT_FLAG_GRIOT: "true",
    });
    expect(flags.findr_enabled).toBe(false);
    expect(flags.griot_enabled).toBe(true);
  });

  it("fails closed in AURION adapter without inventing endpoints or financial balances", async () => {
    expect(AURION_PROJECT_REFERENCE).toBe("1520b79a-7246-4df9-97ed-696c6324db6b");

    const disabledAdapter = createAurionServerAdapter(
      {},
      {
        walletEnabled: false,
        investorEnabled: false,
      },
    );
    expect(disabledAdapter.getConfigStatus().state).toBe("disabled");
    const walletRes = await disabledAdapter.getWalletSnapshot("user-1");
    expect(walletRes.ok).toBe(false);
    if (!walletRes.ok) expect(walletRes.reason).toBe("disabled");

    const invalidCfg = evaluateAurionConfig(
      {
        AURION_API_BASE_URL: "http://insecure.example.com",
        AURION_SERVICE_TOKEN: "tok",
        AURION_WEBHOOK_SECRET: "short",
      },
      true,
    );
    expect(invalidCfg.state).toBe("invalid");

    const unverifiedContractAdapter = createAurionServerAdapter(
      {
        AURION_API_BASE_URL: "https://aurion.example.com",
        AURION_SERVICE_TOKEN: "valid-token",
        AURION_WEBHOOK_SECRET: "a".repeat(32),
      },
      { walletEnabled: true, investorEnabled: true },
    );
    const invRes = await unverifiedContractAdapter.getInvestorEligibility("user-1");
    expect(invRes.ok).toBe(false);
    if (!invRes.ok) expect(invRes.reason).toBe("contract_unverified");
  });
});

describe("Migration 0009 & paired rollback integrity", () => {
  const root = process.cwd();
  const forwardSql = readFileSync(
    resolve(root, "drizzle/migrations/0009_dot_foundation_ventures_and_flags.sql"),
    "utf8",
  );
  const rollbackSql = readFileSync(
    resolve(root, "drizzle/rollbacks/0009_dot_foundation_ventures_and_flags.down.sql"),
    "utf8",
  );
  const journal = JSON.parse(
    readFileSync(resolve(root, "drizzle/migrations/meta/_journal.json"), "utf8"),
  ) as { entries: { idx: number; tag: string }[] };

  it("registers migration 0009 cleanly after 0008_scope_selected_table_reads", () => {
    const idx8 = journal.entries.findIndex((e) => e.tag === "0008_scope_selected_table_reads");
    expect(idx8).toBe(8);
    expect(journal.entries[idx8]?.idx).toBe(8);
    expect(journal.entries[idx8 + 1]?.idx).toBe(9);
    expect(journal.entries[idx8 + 1]?.tag).toBe("0009_dot_foundation_ventures_and_flags");
  });

  it("enables RLS on every new table and enforces immutability + lifecycle guards", () => {
    const newTables = [
      "platform_feature_flags",
      "ventures",
      "venture_members",
      "venture_metrics",
      "venture_documents",
      "venture_audit_log",
    ];
    for (const tbl of newTables) {
      expect(forwardSql).toContain(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`);
      expect(rollbackSql).toContain(`DROP TABLE IF EXISTS public.${tbl};`);
    }

    expect(forwardSql).toContain("BEFORE UPDATE OR DELETE ON public.venture_audit_log");
    expect(forwardSql).toContain("BEFORE UPDATE ON public.ventures");
    expect(forwardSql).toContain("create_spotlight_campaign_atomic");
  });

  it("never drops or truncates pre-existing DOT tables in forward or rollback migrations", () => {
    for (const legacyTable of [
      "profiles",
      "founder_profiles",
      "wallets",
      "transactions",
      "ledger_entries",
      "courses",
      "course_enrollments",
      "academy_programs",
    ]) {
      const dropPattern = new RegExp(`DROP\\s+TABLE.*\\b${legacyTable}\\b`, "i");
      expect(forwardSql).not.toMatch(dropPattern);
      expect(rollbackSql).not.toMatch(dropPattern);
    }
  });
});
