import { describe, expect, it } from "vitest";
import { dotBuildWaitlistSchema, generateDotBuildReferenceCode } from "./dot-build-waitlist";
import {
  DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS,
  DOT_BUILD_AGGREGATE_VALUE_USD,
  DOT_BUILD_PACKAGE_TARGET_USD,
  DOT_BUILD_TARGET_BUILDERS,
  computePackageValuationSummary,
  mergePackageConfigRows,
  updatePackageComponentSchema,
} from "./dot-build-package";

describe("DOT BUILD 2027 waitlist contracts", () => {
  it("validates a complete Route A existing venture waitlist submission", () => {
    const parsed = dotBuildWaitlistSchema.safeParse({
      entryRoute: "existing_venture",
      fullName: "Adaeze Okafor",
      email: "adaeze@agrogrid.africa",
      phoneOrWhatsapp: "+2348012345678",
      country: "Nigeria",
      city: "Lagos",
      builderRole: "founder",
      experienceLevel: "senior_operator",
      weeklyAvailabilityHours: 30,
      skills: ["AI & LLM Systems", "Supply Chain & Logistics Ops"],
      ventureName: "AgroGrid Systems",
      teamSize: 3,
      teamRolesSummary: "1 ML engineer, 1 ops lead, seeking full-stack",
      industry: "Agriculture & Food Production",
      ventureStage: "prototype_mvp",
      problemAndSolution:
        "We help smallholder cold-chain cooperatives reduce post-harvest spoilage using solar-monitored modular crates.",
      resourcePriorities: [
        "DOT BUILD practical curriculum ($10,000 stated value)",
        "GRIOT AI Premium (3 months)",
      ],
      websiteOrLink: "https://agrogrid.africa",
      acknowledgedTerms: true,
      companyFaxTrap: "",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.entryRoute).toBe("existing_venture");
    }
  });

  it("validates a Route B individual builder submission without requiring a venture name", () => {
    const parsed = dotBuildWaitlistSchema.safeParse({
      entryRoute: "individual_builder",
      fullName: "Chidi Nwosu",
      email: "chidi@builders.dev",
      country: "Nigeria",
      builderRole: "technical_builder",
      experienceLevel: "mid_level",
      weeklyAvailabilityHours: 25,
      skills: ["Full-Stack Engineering", "AI & LLM Systems"],
      industry: "Energy & Oil and Gas",
      ventureStage: "first_product",
      problemAndSolution:
        "Experienced backend & LLM engineer seeking an energy grid telemetry venture team to automate predictive maintenance.",
      resourcePriorities: ["Team matching with complementary builders"],
      acknowledgedTerms: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.entryRoute).toBe("individual_builder");
      expect(parsed.data.skills).toContain("AI & LLM Systems");
    }
  });

  it("remains backwards-compatible when entryRoute is omitted", () => {
    const parsed = dotBuildWaitlistSchema.safeParse({
      fullName: "Adaeze Okafor",
      email: "adaeze@agrogrid.africa",
      country: "Nigeria",
      builderRole: "founder",
      industry: "Agriculture & Food Production",
      ventureStage: "prototype_mvp",
      problemAndSolution:
        "We help smallholder cold-chain cooperatives reduce post-harvest spoilage using automated diagnostics.",
      resourcePriorities: [],
      acknowledgedTerms: true,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.entryRoute).toBe("existing_venture");
    }
  });

  it("rejects submissions when programme terms are not acknowledged", () => {
    const parsed = dotBuildWaitlistSchema.safeParse({
      fullName: "Kwame Mensah",
      email: "kwame@example.com",
      country: "Ghana",
      builderRole: "technical_builder",
      industry: "Artificial Intelligence & Software",
      ventureStage: "first_product",
      problemAndSolution:
        "Building multilingual developer tooling and inference pipelines for local financial institutions.",
      resourcePriorities: [],
      acknowledgedTerms: false,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects overly short preliminary venture descriptions", () => {
    const parsed = dotBuildWaitlistSchema.safeParse({
      fullName: "Kwame Mensah",
      email: "kwame@example.com",
      country: "Ghana",
      builderRole: "technical_builder",
      industry: "Artificial Intelligence & Software",
      ventureStage: "first_product",
      problemAndSolution: "Too short",
      resourcePriorities: [],
      acknowledgedTerms: true,
    });

    expect(parsed.success).toBe(false);
  });

  it("generates DB27-XXXXXX formatted reference codes", () => {
    const seeded = generateDotBuildReferenceCode(new Uint8Array([0, 1, 2, 3, 4, 5]));
    expect(seeded).toMatch(/^DB27-[A-Z0-9]{6}$/);
    const randomCode = generateDotBuildReferenceCode();
    expect(randomCode).toMatch(/^DB27-[A-Z0-9]{6}$/);
  });
});

describe("DOT BUILD 2027 $100,000 configurable package model", () => {
  it("keeps $100,000 target per builder and $1B aggregate value without fabricating unapproved component prices", () => {
    const summary = computePackageValuationSummary(DEFAULT_DOT_BUILD_PACKAGE_COMPONENTS);
    expect(summary.targetPackageUsd).toBe(DOT_BUILD_PACKAGE_TARGET_USD);
    expect(summary.builderCapacity).toBe(DOT_BUILD_TARGET_BUILDERS);
    expect(summary.aggregateTargetUsd).toBe(DOT_BUILD_AGGREGATE_VALUE_USD);
    expect(summary.aggregateTargetUsd).toBe(1_000_000_000);
    // Only DOT BUILD Education ($10,000) is approved by default; the other 6 remain pending internal valuation
    expect(summary.approvedTotalUsd).toBe(10_000);
    expect(summary.approvedComponentCount).toBe(1);
    expect(summary.pendingComponentCount).toBe(6);
    expect(summary.isFullyApproved).toBe(false);
    expect(summary.countsByBenefitType.guaranteed).toBe(3);
    expect(summary.countsByBenefitType.opportunity_based).toBe(3);
    expect(summary.countsByBenefitType.conditional).toBe(1);
  });

  it("merges admin-configured DB overrides cleanly onto the A-G package catalog", () => {
    const merged = mergePackageConfigRows([
      {
        component_key: "griot_ai_premium",
        stated_value_usd: 15000,
        valuation_status: "approved",
        benefit_type: "guaranteed",
      },
    ]);
    const griot = merged.find((c) => c.key === "griot_ai_premium");
    expect(griot?.statedValueUsd).toBe(15000);
    expect(griot?.valuationStatus).toBe("approved");
    const summary = computePackageValuationSummary(merged);
    expect(summary.approvedTotalUsd).toBe(25_000);
    expect(summary.pendingComponentCount).toBe(5);
  });

  it("rejects inconsistent valuation updates (approved without USD or pending with USD)", () => {
    const approvedWithoutValue = updatePackageComponentSchema.safeParse({
      key: "griot_ai_premium",
      title: "GRIOT AI Premium",
      subtitle: "AI-assisted venture & product build",
      durationLabel: "3 months",
      statedValueUsd: null,
      valuationStatus: "approved",
      benefitType: "guaranteed",
      deliverables: ["3 months GRIOT AI Premium access"],
      qualificationNote: "Provisioned on admission.",
      reason: "Board valuation approval",
    });
    expect(approvedWithoutValue.success).toBe(false);

    const pendingWithValue = updatePackageComponentSchema.safeParse({
      key: "google_ai_pro",
      title: "Google AI Pro",
      subtitle: "3 months individual Google AI Pro subscription",
      durationLabel: "3 months",
      statedValueUsd: 500,
      valuationStatus: "pending_internal_valuation",
      benefitType: "guaranteed",
      deliverables: ["Individual subscription"],
      qualificationNote: "Distinct from Gemini API credits.",
      reason: "Revert to pending",
    });
    expect(pendingWithValue.success).toBe(false);
  });
});
