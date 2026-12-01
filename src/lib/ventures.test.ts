import { describe, expect, it } from "vitest";
import {
  addVentureDocumentSchema,
  createVentureDraftSchema,
  evaluateVenturePermissions,
  filterVentureForAudience,
  isSafeHttpsUrl,
  slugifyVentureName,
  upsertVentureMetricSchema,
  validateLifecycleTransition,
  type VentureDocumentRecord,
  type VentureMemberRecord,
  type VentureMetricRecord,
  type VentureRecord,
} from "./ventures";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const COFOUNDER_ID = "22222222-2222-4222-8222-222222222222";
const EDITOR_ID = "33333333-3333-4333-8333-333333333333";
const VIEWER_ID = "44444444-4444-4444-8444-444444444444";
const OUTSIDER_ID = "55555555-5555-4555-8555-555555555555";
const ADMIN_ID = "66666666-6666-4666-8666-666666666666";
const VENTURE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const BASE_MEMBERS: VentureMemberRecord[] = [
  {
    user_id: OWNER_ID,
    role: "owner",
    status: "active",
    can_edit: true,
    can_manage_team: true,
    can_submit: true,
  },
  {
    user_id: COFOUNDER_ID,
    role: "co_founder",
    status: "active",
    can_edit: true,
    can_manage_team: true,
    can_submit: true,
  },
  {
    user_id: EDITOR_ID,
    role: "team_editor",
    status: "active",
    can_edit: true,
    can_manage_team: true, // even if true in row, team_editor must not manage team
    can_submit: false,
  },
  {
    user_id: VIEWER_ID,
    role: "viewer",
    status: "active",
    can_edit: false,
    can_manage_team: false,
    can_submit: false,
  },
];

describe("Venture validation & slug sanitization", () => {
  it("normalizes names into strict lowercase hyphenated slugs", () => {
    expect(slugifyVentureName("Kora Logistics Ltd.")).toBe("kora-logistics-ltd");
    expect(slugifyVentureName("  A&B   Pay! 2026 ")).toBe("a-b-pay-2026");
    expect(slugifyVentureName("?")).toBe("venture");
  });

  it("allows only HTTPS URLs and blocks javascript:/http:/data: schemes", () => {
    expect(isSafeHttpsUrl("https://dotlive.cv")).toBe(true);
    expect(isSafeHttpsUrl("")).toBe(true);
    expect(isSafeHttpsUrl(null)).toBe(true);
    expect(isSafeHttpsUrl("http://insecure.example")).toBe(false);
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsUrl("data:text/html,<h1>hi</h1>")).toBe(false);
  });

  it("validates venture draft payloads and rejects unsafe URLs or bad slugs", () => {
    const ok = createVentureDraftSchema.safeParse({
      name: "Kora Logistics",
      slug: "kora-logistics",
      sector: "Logistics",
      stage: "MVP",
      website_url: "https://kora.example.com",
    });
    expect(ok.success).toBe(true);

    const badSlug = createVentureDraftSchema.safeParse({
      name: "Kora",
      slug: "Kora_Bad!",
      sector: "Logistics",
      stage: "MVP",
    });
    expect(badSlug.success).toBe(false);

    const badUrl = createVentureDraftSchema.safeParse({
      name: "Kora",
      slug: "kora-valid",
      sector: "Logistics",
      stage: "MVP",
      website_url: "javascript:void(0)",
    });
    expect(badUrl.success).toBe(false);
  });

  it("enforces metric bounds and document location requirement", () => {
    expect(
      upsertVentureMetricSchema.safeParse({
        ventureId: VENTURE_ID,
        periodLabel: "Q4 2026",
        customersCount: -5,
        visibility: "investor",
      }).success,
    ).toBe(false);

    expect(
      addVentureDocumentSchema.safeParse({
        ventureId: VENTURE_ID,
        docType: "pitch_deck",
        title: "Seed Deck",
        visibility: "investor",
      }).success,
    ).toBe(false);

    expect(
      addVentureDocumentSchema.safeParse({
        ventureId: VENTURE_ID,
        docType: "pitch_deck",
        title: "Seed Deck",
        externalUrl: "https://docs.example.com/seed-deck.pdf",
        visibility: "investor",
      }).success,
    ).toBe(true);
  });
});

describe("Venture ownership & team authorization", () => {
  it("grants owner full permissions and enforces granular team roles", () => {
    const ownerPerms = evaluateVenturePermissions({
      ventureOwnerId: OWNER_ID,
      members: BASE_MEMBERS,
      actorId: OWNER_ID,
      isActorActive: true,
      isActorAdmin: false,
    });
    expect(ownerPerms).toEqual({
      isOwner: true,
      isMember: true,
      canEdit: true,
      canManageTeam: true,
      canSubmit: true,
      canArchive: true,
      canReview: false,
    });

    const editorPerms = evaluateVenturePermissions({
      ventureOwnerId: OWNER_ID,
      members: BASE_MEMBERS,
      actorId: EDITOR_ID,
      isActorActive: true,
      isActorAdmin: false,
    });
    expect(editorPerms.canEdit).toBe(true);
    expect(editorPerms.canManageTeam).toBe(false);
    expect(editorPerms.canSubmit).toBe(false);
    expect(editorPerms.canArchive).toBe(false);

    const viewerPerms = evaluateVenturePermissions({
      ventureOwnerId: OWNER_ID,
      members: BASE_MEMBERS,
      actorId: VIEWER_ID,
      isActorActive: true,
      isActorAdmin: false,
    });
    expect(viewerPerms.isMember).toBe(true);
    expect(viewerPerms.canEdit).toBe(false);
    expect(viewerPerms.canSubmit).toBe(false);
  });

  it("blocks outsiders, revoked members, and suspended owners from modifying a venture", () => {
    const outsider = evaluateVenturePermissions({
      ventureOwnerId: OWNER_ID,
      members: BASE_MEMBERS,
      actorId: OUTSIDER_ID,
      isActorActive: true,
      isActorAdmin: false,
    });
    expect(outsider.isMember).toBe(false);
    expect(outsider.canEdit).toBe(false);
    expect(outsider.canSubmit).toBe(false);

    const revoked = evaluateVenturePermissions({
      ventureOwnerId: OWNER_ID,
      members: [
        {
          user_id: COFOUNDER_ID,
          role: "co_founder",
          status: "revoked",
          can_edit: true,
          can_manage_team: true,
          can_submit: true,
        },
      ],
      actorId: COFOUNDER_ID,
      isActorActive: true,
      isActorAdmin: false,
    });
    expect(revoked.isMember).toBe(false);
    expect(revoked.canEdit).toBe(false);

    const suspendedOwner = evaluateVenturePermissions({
      ventureOwnerId: OWNER_ID,
      members: BASE_MEMBERS,
      actorId: OWNER_ID,
      isActorActive: false,
      isActorAdmin: false,
    });
    expect(suspendedOwner.canEdit).toBe(false);
    expect(suspendedOwner.canSubmit).toBe(false);
    expect(suspendedOwner.canManageTeam).toBe(false);
  });
});

describe("Controlled venture lifecycle state machine", () => {
  const ownerPerms = evaluateVenturePermissions({
    ventureOwnerId: OWNER_ID,
    members: BASE_MEMBERS,
    actorId: OWNER_ID,
    isActorActive: true,
    isActorAdmin: false,
  });
  const adminPerms = evaluateVenturePermissions({
    ventureOwnerId: OWNER_ID,
    members: BASE_MEMBERS,
    actorId: ADMIN_ID,
    isActorActive: true,
    isActorAdmin: true,
  });

  it("enforces draft -> submitted -> under_review -> approved -> published", () => {
    const validDesc = "B2B cold-chain logistics network serving 140 pharmacies across West Africa.";

    expect(
      validateLifecycleTransition({
        currentStatus: "draft",
        targetStatus: "submitted",
        description: "Too short",
        permissions: ownerPerms,
      }).ok,
    ).toBe(false);

    expect(
      validateLifecycleTransition({
        currentStatus: "draft",
        targetStatus: "submitted",
        description: validDesc,
        permissions: ownerPerms,
      }).ok,
    ).toBe(true);

    expect(
      validateLifecycleTransition({
        currentStatus: "submitted",
        targetStatus: "under_review",
        description: validDesc,
        permissions: ownerPerms,
      }).ok,
    ).toBe(false);

    expect(
      validateLifecycleTransition({
        currentStatus: "submitted",
        targetStatus: "under_review",
        description: validDesc,
        permissions: adminPerms,
      }).ok,
    ).toBe(true);

    expect(
      validateLifecycleTransition({
        currentStatus: "under_review",
        targetStatus: "approved",
        description: validDesc,
        permissions: adminPerms,
      }).ok,
    ).toBe(true);

    expect(
      validateLifecycleTransition({
        currentStatus: "approved",
        targetStatus: "published",
        description: validDesc,
        permissions: ownerPerms,
      }).ok,
    ).toBe(true);
  });

  it("blocks self-approval, direct draft publication, and feedback-less rejections", () => {
    const validDesc = "B2B cold-chain logistics network serving 140 pharmacies across West Africa.";

    expect(
      validateLifecycleTransition({
        currentStatus: "draft",
        targetStatus: "published",
        description: validDesc,
        permissions: ownerPerms,
      }).ok,
    ).toBe(false);

    expect(
      validateLifecycleTransition({
        currentStatus: "submitted",
        targetStatus: "approved",
        description: validDesc,
        permissions: ownerPerms,
      }).ok,
    ).toBe(false);

    expect(
      validateLifecycleTransition({
        currentStatus: "under_review",
        targetStatus: "changes_requested",
        description: validDesc,
        feedback: "   ",
        permissions: adminPerms,
      }).ok,
    ).toBe(false);

    expect(
      validateLifecycleTransition({
        currentStatus: "under_review",
        targetStatus: "changes_requested",
        description: validDesc,
        feedback: "Attach customer traction evidence before approval.",
        permissions: adminPerms,
      }).ok,
    ).toBe(true);

    expect(
      validateLifecycleTransition({
        currentStatus: "published",
        targetStatus: "suspended",
        description: validDesc,
        feedback: "",
        permissions: adminPerms,
      }).ok,
    ).toBe(false);
  });
});

describe("Venture visibility redaction", () => {
  const sampleVenture: VentureRecord = {
    id: VENTURE_ID,
    slug: "kora-logistics",
    owner_id: OWNER_ID,
    name: "Kora Logistics",
    logo_url: null,
    tagline: "Cold-chain distribution",
    description: "Detailed public venture overview.",
    sector: "Logistics",
    country: "Nigeria",
    city: "Lagos",
    stage: "Early Traction",
    business_model: "B2B SaaS + per-shipment fee",
    website_url: "https://kora.example.com",
    lifecycle_status: "published",
    visibility_config: {
      description: "public",
      traction: "public",
      documents: "public",
      team: "public",
      contact: "investor",
    },
    public_contact: {
      email: "founders@kora.example.com",
      website: "https://kora.example.com",
      linkedin: null,
    },
    review_feedback: "Internal admin note: verified CAC certificate",
    reviewed_by: ADMIN_ID,
    reviewed_at: "2026-12-01T00:00:00Z",
    submitted_at: "2026-11-30T00:00:00Z",
    published_at: "2026-12-01T00:00:00Z",
    archived_at: null,
    created_at: "2026-11-29T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  };

  const sampleMetrics: VentureMetricRecord[] = [
    {
      id: "m1",
      venture_id: VENTURE_ID,
      period_label: "Q4 2026",
      customers_count: 140,
      monthly_revenue_usd: 18500,
      operating_metric_label: null,
      operating_metric_value: null,
      traction_summary: "Public summary",
      evidence_url: null,
      evidence_note: null,
      visibility: "public",
      created_by: OWNER_ID,
      created_at: "2026-12-01T00:00:00Z",
    },
    {
      id: "m2",
      venture_id: VENTURE_ID,
      period_label: "Q4 2026 Margin",
      customers_count: null,
      monthly_revenue_usd: 18500,
      operating_metric_label: "Gross Margin",
      operating_metric_value: "62%",
      traction_summary: "Investor-only breakdown",
      evidence_url: "https://evidence.example.com/pnl",
      evidence_note: null,
      visibility: "investor",
      created_by: OWNER_ID,
      created_at: "2026-12-01T00:00:00Z",
    },
    {
      id: "m3",
      venture_id: VENTURE_ID,
      period_label: "Internal Burn",
      customers_count: null,
      monthly_revenue_usd: null,
      operating_metric_label: "Runway",
      operating_metric_value: "11 months",
      traction_summary: "Private board note",
      evidence_url: null,
      evidence_note: null,
      visibility: "private",
      created_by: OWNER_ID,
      created_at: "2026-12-01T00:00:00Z",
    },
  ];

  const sampleDocs: VentureDocumentRecord[] = [
    {
      id: "d1",
      venture_id: VENTURE_ID,
      doc_type: "pitch_deck",
      title: "Public One-Pager",
      storage_path: null,
      external_url: "https://docs.example.com/public.pdf",
      mime_type: "application/pdf",
      size_bytes: 1024,
      visibility: "public",
      uploaded_by: OWNER_ID,
      created_at: "2026-12-01T00:00:00Z",
    },
    {
      id: "d2",
      venture_id: VENTURE_ID,
      doc_type: "financials",
      title: "Investor Financial Model",
      storage_path: null,
      external_url: "https://docs.example.com/model.xlsx",
      mime_type: null,
      size_bytes: 2048,
      visibility: "investor",
      uploaded_by: OWNER_ID,
      created_at: "2026-12-01T00:00:00Z",
    },
    {
      id: "d3",
      venture_id: VENTURE_ID,
      doc_type: "incorporation",
      title: "Private Cap Table",
      storage_path: null,
      external_url: "https://docs.example.com/captable.pdf",
      mime_type: null,
      size_bytes: 3072,
      visibility: "private",
      uploaded_by: OWNER_ID,
      created_at: "2026-12-01T00:00:00Z",
    },
  ];

  it("redacts investor/private data, investor-only contacts, and review notes for public viewers", () => {
    const pub = filterVentureForAudience({
      venture: sampleVenture,
      metrics: sampleMetrics,
      documents: sampleDocs,
      members: BASE_MEMBERS,
      audience: "public",
    });
    expect(pub.metrics.map((m) => m.id)).toEqual(["m1"]);
    expect(pub.documents.map((d) => d.id)).toEqual(["d1"]);
    expect(pub.contact.email).toBeNull();
    expect(pub.venture.review_feedback).toBeNull();
    expect(pub.venture.reviewed_by).toBeNull();
  });

  it("allows verified investors to see investor-scoped items while blocking private records", () => {
    const inv = filterVentureForAudience({
      venture: sampleVenture,
      metrics: sampleMetrics,
      documents: sampleDocs,
      members: BASE_MEMBERS,
      audience: "verified_investor",
    });
    expect(inv.metrics.map((m) => m.id)).toEqual(["m1", "m2"]);
    expect(inv.documents.map((d) => d.id)).toEqual(["d1", "d2"]);
    expect(inv.contact.email).toBe("founders@kora.example.com");
    expect(inv.venture.review_feedback).toBeNull();
  });

  it("grants full visibility including private items and review feedback to team or admin", () => {
    const team = filterVentureForAudience({
      venture: sampleVenture,
      metrics: sampleMetrics,
      documents: sampleDocs,
      members: BASE_MEMBERS,
      audience: "team_or_admin",
    });
    expect(team.metrics.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);
    expect(team.documents.map((d) => d.id)).toEqual(["d1", "d2", "d3"]);
    expect(team.venture.review_feedback).toContain("verified CAC certificate");
  });
});
