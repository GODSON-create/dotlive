import { describe, expect, it } from "vitest";
import {
  RESOURCE_CATALOG_META,
  canEditApplicationStatus,
  canManageDotBuildProgramme,
  canMutatePaymentIntent,
  canReviewDotBuildSubmissions,
  computeApplicationFeeRequirement,
  computeBuilderVentureMatchScore,
  computeEvaluationOverallScore,
  escapeCsvCell,
  generateApplicationCode,
  isSafeHttpsOrStorageUrl,
  proposeTeamMatchSchema,
  resolveMatchConsentTransition,
  validateEntitlementTransition,
} from "./dot-build-programme";

describe("DOT BUILD 2027 fee separation & route rules", () => {
  it("applies $200 USD per venture for non-Nigerian Route A venture teams", () => {
    const rule = computeApplicationFeeRequirement("existing_venture", "Kenya");
    expect(rule.feeRequired).toBe(true);
    expect(rule.currency).toBe("USD");
    expect(rule.amountMinor).toBe(20_000);
    expect(rule.amountDisplay).toContain("$200");
  });

  it("applies ₦300,000 for Nigerian Route A venture teams", () => {
    const rule = computeApplicationFeeRequirement("existing_venture", "Nigeria");
    expect(rule.feeRequired).toBe(true);
    expect(rule.currency).toBe("NGN");
    expect(rule.amountMinor).toBe(30_000_000);
    expect(rule.amountDisplay).toContain("₦300,000");
  });

  it("never charges Route B individual builders to join the contributor-matching pool", () => {
    const ngRule = computeApplicationFeeRequirement("individual_builder", "Nigeria");
    const globalRule = computeApplicationFeeRequirement("individual_builder", "Ghana");
    expect(ngRule.feeRequired).toBe(false);
    expect(ngRule.amountMinor).toBe(0);
    expect(globalRule.feeRequired).toBe(false);
    expect(globalRule.currency).toBeNull();
  });
});

describe("DOT BUILD 2027 mutual-consent team matching", () => {
  it("requires BOTH builder and team lead acceptance to reach matched status", () => {
    const step1 = resolveMatchConsentTransition({
      builderUserId: "builder-1",
      teamLeadUserId: "lead-1",
      actor: "builder",
      decision: "accepted",
      currentBuilderConsent: "pending",
      currentLeadConsent: "pending",
      equityNoticeAcknowledged: true,
    });
    expect(step1.ok).toBe(true);
    if (step1.ok) {
      expect(step1.status).toBe("builder_accepted");
    }

    const step2 = resolveMatchConsentTransition({
      builderUserId: "builder-1",
      teamLeadUserId: "lead-1",
      actor: "venture_lead",
      decision: "accepted",
      currentBuilderConsent: "accepted",
      currentLeadConsent: "pending",
      equityNoticeAcknowledged: true,
    });
    expect(step2.ok).toBe(true);
    if (step2.ok) {
      expect(step2.status).toBe("matched");
    }
  });

  it("blocks self-matching and requires equity non-conferral acknowledgment", () => {
    const selfMatch = resolveMatchConsentTransition({
      builderUserId: "same-user",
      teamLeadUserId: "same-user",
      actor: "builder",
      decision: "accepted",
      currentBuilderConsent: "pending",
      currentLeadConsent: "pending",
      equityNoticeAcknowledged: true,
    });
    expect(selfMatch.ok).toBe(false);

    const noEquityAck = resolveMatchConsentTransition({
      builderUserId: "builder-1",
      teamLeadUserId: "lead-1",
      actor: "builder",
      decision: "accepted",
      currentBuilderConsent: "pending",
      currentLeadConsent: "pending",
      equityNoticeAcknowledged: false,
    });
    expect(noEquityAck.ok).toBe(false);

    const schemaNoAck = proposeTeamMatchSchema.safeParse({
      applicationId: "00000000-0000-4000-8000-000000000001",
      builderUserId: "00000000-0000-4000-8000-000000000002",
      proposedRole: "ML Engineer",
      equityNoticeAcknowledged: false,
    });
    expect(schemaNoAck.success).toBe(false);
  });

  it("declines cleanly if either party rejects", () => {
    const declined = resolveMatchConsentTransition({
      builderUserId: "builder-1",
      teamLeadUserId: "lead-1",
      actor: "venture_lead",
      decision: "declined",
      currentBuilderConsent: "accepted",
      currentLeadConsent: "pending",
      equityNoticeAcknowledged: true,
    });
    expect(declined.ok).toBe(true);
    if (declined.ok) {
      expect(declined.status).toBe("declined");
    }
  });

  it("scores skills and industry alignment transparently", () => {
    const high = computeBuilderVentureMatchScore({
      builderSkills: ["AI & LLM Systems", "Full-Stack Engineering"],
      builderIndustries: ["Energy & Oil and Gas"],
      builderHoursPerWeek: 30,
      ventureOpenRoles: ["AI & LLM Systems", "Full-Stack Engineering"],
      ventureIndustry: "Energy & Oil and Gas",
    });
    const low = computeBuilderVentureMatchScore({
      builderSkills: ["Product Design (UI/UX)"],
      builderIndustries: ["Education & Skills"],
      builderHoursPerWeek: 10,
      ventureOpenRoles: ["Industrial IoT & Hardware"],
      ventureIndustry: "Energy & Oil and Gas",
    });
    expect(high.score).toBe(100);
    expect(high.industryAligned).toBe(true);
    expect(low.score).toBeLessThan(30);
  });
});

describe("DOT BUILD 2027 resource entitlements, evaluations & permissions", () => {
  it("marks physical hub & equipment as conditional and never auto-promised on admission", () => {
    expect(RESOURCE_CATALOG_META.hub_access.benefitType).toBe("conditional");
    expect(RESOURCE_CATALOG_META.hub_access.autoPromiseOnAdmission).toBe(false);
    expect(RESOURCE_CATALOG_META.equipment_allocation.benefitType).toBe("conditional");
    expect(RESOURCE_CATALOG_META.equipment_allocation.autoPromiseOnAdmission).toBe(false);
    expect(RESOURCE_CATALOG_META.dot_build_education.benefitType).toBe("guaranteed");
    expect(RESOURCE_CATALOG_META.google_ai_pro.description.toLowerCase()).toContain(
      "distinct from gemini api",
    );
  });

  it("enforces promised -> allocated -> activated -> delivered entitlement progression", () => {
    expect(validateEntitlementTransition("promised", "allocated").ok).toBe(true);
    expect(validateEntitlementTransition("allocated", "activated").ok).toBe(true);
    expect(validateEntitlementTransition("activated", "delivered").ok).toBe(true);
    // Cannot jump straight from promised to delivered without allocation
    expect(validateEntitlementTransition("promised", "delivered").ok).toBe(false);
  });

  it("computes normalized 0-100 human evaluation rubric scores", () => {
    expect(
      computeEvaluationOverallScore({
        problemSignificanceScore: 5,
        operationalImpactScore: 5,
        aiDepthScore: 5,
        executionCapabilityScore: 5,
        evidenceQualityScore: 5,
        commercialViabilityScore: 5,
      }),
    ).toBe(100);

    expect(
      computeEvaluationOverallScore({
        problemSignificanceScore: 4,
        operationalImpactScore: 4,
        aiDepthScore: 3,
        executionCapabilityScore: 4,
        evidenceQualityScore: 3,
        commercialViabilityScore: 4,
      }),
    ).toBeCloseTo(74, 1);
  });

  it("enforces admin and reviewer role permissions", () => {
    expect(canManageDotBuildProgramme(["founder", "builder"])).toBe(false);
    expect(canManageDotBuildProgramme(["moderator"])).toBe(false);
    expect(canManageDotBuildProgramme(["admin"])).toBe(true);
    expect(canManageDotBuildProgramme(["super_admin"])).toBe(true);

    expect(canReviewDotBuildSubmissions(["founder"])).toBe(false);
    expect(canReviewDotBuildSubmissions(["moderator"])).toBe(true);
    expect(canReviewDotBuildSubmissions(["admin"])).toBe(true);
  });

  it("generates DBA27 codes and neutralizes CSV formula injection", () => {
    expect(generateApplicationCode()).toMatch(/^DBA27-[A-Z0-9]{6}$/);
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell('Venture, "Alpha"')).toBe('"Venture, ""Alpha"""');
  });

  it("blocks unsafe URLs and enforces application/payment immutability guards", () => {
    expect(isSafeHttpsOrStorageUrl("https://dotlive.cv/deck.pdf")).toBe(true);
    expect(isSafeHttpsOrStorageUrl("storage://documents/user-1/dot-build-2027/file.pdf")).toBe(
      true,
    );
    expect(isSafeHttpsOrStorageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsOrStorageUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpsOrStorageUrl("storage://documents/../secret.pdf")).toBe(false);

    expect(canEditApplicationStatus("draft")).toBe(true);
    expect(canEditApplicationStatus("fee_pending")).toBe(true);
    expect(canEditApplicationStatus("under_review")).toBe(false);
    expect(canEditApplicationStatus("admitted")).toBe(false);
    expect(canEditApplicationStatus("rejected")).toBe(false);

    expect(canMutatePaymentIntent("unpaid")).toBe(true);
    expect(canMutatePaymentIntent("pending")).toBe(true);
    expect(canMutatePaymentIntent("paid")).toBe(false);
    expect(canMutatePaymentIntent("waived")).toBe(false);
    expect(canMutatePaymentIntent("refunded")).toBe(false);
  });
});
