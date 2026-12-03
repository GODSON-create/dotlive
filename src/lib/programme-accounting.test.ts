import { describe, expect, it } from "vitest";
import {
  COMBINED_STATED_PROGRAMME_ALLOCATION_USD,
  DOT_PROGRAMMES_CATALOG,
  computeFinancialSeparationSummary,
  computeProgrammeOverlapReport,
  computeValuationIntegrityReport,
  programmeComponentIntegritySchema,
  type ProgrammePackageComponentIntegrity,
} from "./programme-accounting";

describe("DOT Programme Accounting Model ($1B + $10B = $11B)", () => {
  it("defines separate DOT BUILD 2027 and Wider Builder Network allocations totaling $11B", () => {
    expect(DOT_PROGRAMMES_CATALOG.dot_build_2027.targetParticipants).toBe(10_000);
    expect(DOT_PROGRAMMES_CATALOG.dot_build_2027.statedPackageValueUsd).toBe(100_000);
    expect(DOT_PROGRAMMES_CATALOG.dot_build_2027.totalStatedAllocationUsd).toBe(1_000_000_000);

    expect(DOT_PROGRAMMES_CATALOG.builder_dev_network.targetParticipants).toBe(1_000_000);
    expect(DOT_PROGRAMMES_CATALOG.builder_dev_network.statedPackageValueUsd).toBe(10_000);
    expect(DOT_PROGRAMMES_CATALOG.builder_dev_network.totalStatedAllocationUsd).toBe(
      10_000_000_000,
    );

    expect(COMBINED_STATED_PROGRAMME_ALLOCATION_USD).toBe(11_000_000_000);
  });

  it("reports overlap across programmes without double-counting unique individuals", () => {
    const report = computeProgrammeOverlapReport([
      // User 1 is in BOTH DOT BUILD 2027 and Wider Builder Network
      { userId: "u1", programmeKey: "dot_build_2027", status: "active" },
      { userId: "u1", programmeKey: "builder_dev_network", status: "active" },
      // User 2 is ONLY in DOT BUILD 2027
      { userId: "u2", programmeKey: "dot_build_2027", status: "admitted" },
      // User 3 is ONLY in Wider Builder Network
      { userId: "u3", programmeKey: "builder_dev_network", status: "active" },
      // User 4 is waitlisted (pipeline, not active participant)
      { userId: "u4", programmeKey: "dot_build_2027", status: "waitlisted" },
      // User 5 withdrew (excluded from active & pipeline)
      { userId: "u5", programmeKey: "builder_dev_network", status: "withdrawn" },
    ]);

    expect(report.byProgramme.dot_build_2027.activeParticipants).toBe(2);
    expect(report.byProgramme.dot_build_2027.pipelineApplicants).toBe(1);
    expect(report.byProgramme.builder_dev_network.activeParticipants).toBe(2);
    expect(report.grossActiveEnrolments).toBe(4);
    expect(report.uniqueActiveIndividuals).toBe(3); // u1, u2, u3 (NOT 4!)
    expect(report.overlapActiveIndividuals).toBe(1); // u1
    expect(report.dotBuildOnlyIndividuals).toBe(1); // u2
    expect(report.networkOnlyIndividuals).toBe(1); // u3
    expect(
      report.dotBuildOnlyIndividuals +
        report.networkOnlyIndividuals +
        report.overlapActiveIndividuals,
    ).toBe(report.uniqueActiveIndividuals);
  });

  it("refuses to mark $100k package as fully verified while components remain pending", () => {
    const components: ProgrammePackageComponentIntegrity[] = [
      {
        programmeKey: "dot_build_2027",
        componentKey: "dot_build_education",
        code: "A",
        title: "DOT BUILD Education",
        description: "90-day venture creation curriculum",
        quantityLabel: "1 seat",
        quantityNumeric: 1,
        durationLabel: "90 days",
        independentReferenceValuationUsd: 10_000,
        evidenceSource: "Avantage Education approved curriculum schedule",
        approvalStatus: "approved",
        benefitType: "guaranteed",
        deliveryResponsibility: "Avantage Education",
        capacityLimit: 10_000,
        eligibilityCriteria: "Admitted DOT BUILD 2027 builders",
        actualDeliveryStatus: "not_started",
      },
      {
        programmeKey: "dot_build_2027",
        componentKey: "griot_ai_premium",
        code: "B",
        title: "GRIOT AI Premium",
        description: "3 months premium GRIOT access",
        quantityLabel: "1 seat",
        quantityNumeric: 1,
        durationLabel: "3 months",
        independentReferenceValuationUsd: null,
        evidenceSource: null,
        approvalStatus: "pending_internal_valuation",
        benefitType: "guaranteed",
        deliveryResponsibility: "GRIOT Platform",
        capacityLimit: 10_000,
        eligibilityCriteria: "Admitted DOT BUILD 2027 builders",
        actualDeliveryStatus: "not_started",
      },
    ];

    const integrity = computeValuationIntegrityReport("dot_build_2027", components);
    expect(integrity.approvedValuationUsd).toBe(10_000);
    expect(integrity.unverifiedTargetGapUsd).toBe(90_000);
    expect(integrity.verifiedSharePct).toBe(10);
    expect(integrity.canRepresentAsFullyVerified).toBe(false);
    expect(integrity.countsByApprovalStatus.pending_internal_valuation).toBe(1);
  });

  it("enforces valuation schema rules against unverified approvals or fabricated pending figures", () => {
    const approvedWithoutEvidence = programmeComponentIntegritySchema.safeParse({
      programmeKey: "dot_build_2027",
      componentKey: "google_ai_pro",
      code: "C",
      title: "Google AI Pro",
      description: "3 months Google AI Pro subscription",
      quantityLabel: "1 seat",
      quantityNumeric: 1,
      durationLabel: "3 months",
      independentReferenceValuationUsd: 60,
      evidenceSource: null,
      approvalStatus: "approved",
      benefitType: "guaranteed",
      deliveryResponsibility: "DOT Ops",
      capacityLimit: 10_000,
      eligibilityCriteria: "Admitted builders",
      actualDeliveryStatus: "not_started",
    });
    expect(approvedWithoutEvidence.success).toBe(false);

    const pendingWithFabricatedNumber = programmeComponentIntegritySchema.safeParse({
      programmeKey: "dot_build_2027",
      componentKey: "google_ai_pro",
      code: "C",
      title: "Google AI Pro",
      description: "3 months Google AI Pro subscription",
      quantityLabel: "1 seat",
      quantityNumeric: 1,
      durationLabel: "3 months",
      independentReferenceValuationUsd: 5000,
      evidenceSource: null,
      approvalStatus: "pending_internal_valuation",
      benefitType: "guaranteed",
      deliveryResponsibility: "DOT Ops",
      capacityLimit: 10_000,
      eligibilityCriteria: "Admitted builders",
      actualDeliveryStatus: "not_started",
    });
    expect(pendingWithFabricatedNumber.success).toBe(false);
  });

  it("strictly separates stated package allocations, actual delivery, cash spend, and funding raised", () => {
    const summary = computeFinancialSeparationSummary(
      [
        { programmeKey: "dot_build_2027", status: "delivered", approvedUnitValueUsd: 10_000 },
        { programmeKey: "dot_build_2027", status: "allocated", approvedUnitValueUsd: 10_000 },
        { programmeKey: "dot_build_2027", status: "promised", approvedUnitValueUsd: null },
        { programmeKey: "builder_dev_network", status: "suspended", approvedUnitValueUsd: null },
      ],
      [
        { programmeKey: "dot_build_2027", category: "cash_expenditure", amountUsd: 12_500 },
        { programmeKey: "dot_build_2027", category: "funding_raised", amountUsd: 250_000 },
        { programmeKey: "dot_build_2027", category: "application_fee_revenue", amountUsd: 400 },
        {
          programmeKey: "builder_dev_network",
          category: "partner_in_kind_grant",
          amountUsd: 50_000,
        },
      ],
    );

    expect(summary.statedAllocations.combinedStatedUsd).toBe(11_000_000_000);
    expect(summary.resourceDelivery.deliveredApprovedStatedValueUsd).toBe(10_000);
    expect(summary.resourceDelivery.countsByStatus.allocated).toBe(1);
    expect(summary.resourceDelivery.countsByStatus.suspended).toBe(1);
    expect(summary.actualFinancials.cashExpenditureUsd).toBe(12_500);
    expect(summary.actualFinancials.fundingRaisedUsd).toBe(250_000);
    expect(summary.actualFinancials.applicationFeeRevenueUsd).toBe(400);
    expect(summary.actualFinancials.partnerInKindGrantsUsd).toBe(50_000);
  });
});
