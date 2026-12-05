import { describe, expect, it } from "vitest";
import {
  DOT_DARK_PALETTE,
  DOT_LIGHT_PALETTE,
  mobileAttachDocumentSchema,
  mobileCreateVentureSchema,
  mobileOnboardingInputSchema,
  mobileProfileUpdateSchema,
  mobileUpdateVentureSchema,
  resolveNativeDeepLinkPath,
} from "./contracts";
import { buildMobilePriorityActions } from "./api-auth.server";
import { buildContextualGriotPrompts, evaluateGriotConfig } from "./griot.server";

describe("DOT Mobile shared contracts & design tokens", () => {
  it("provides dark and light palette parity with non-empty hex colors", () => {
    expect(DOT_DARK_PALETTE.canvas).toBe("#07120E");
    expect(DOT_DARK_PALETTE.emerald).toBe("#3CC48A");
    expect(DOT_LIGHT_PALETTE.canvas).toBe("#F5F7F6");
    expect(DOT_LIGHT_PALETTE.heroInk).toBe(DOT_DARK_PALETTE.heroInk);
  });

  it("validates progressive mobile onboarding payload and rejects privileged roles", () => {
    const ok = mobileOnboardingInputSchema.safeParse({
      name: "Adaeze Okafor",
      username: "adaeze.builds",
      objective: "create_venture",
      experienceLevel: "first_time",
      roles: ["founder", "builder"],
      skills: ["AI / ML Engineering", "Product Management"],
    });
    expect(ok.success).toBe(true);

    const badRole = mobileOnboardingInputSchema.safeParse({
      name: "Adaeze Okafor",
      roles: ["admin"],
    });
    expect(badRole.success).toBe(false);
  });

  it("validates venture creation and blocks non-https websites", () => {
    const valid = mobileCreateVentureSchema.safeParse({
      name: "Kora Coldchain",
      sector: "Agriculture",
      stage: "MVP",
      websiteUrl: "https://koracoldchain.com",
    });
    expect(valid.success).toBe(true);

    const unsafe = mobileCreateVentureSchema.safeParse({
      name: "Kora Coldchain",
      sector: "Agriculture",
      websiteUrl: "javascript:alert(1)",
    });
    expect(unsafe.success).toBe(false);
  });

  it("validates profile patch schema", () => {
    const ok = mobileProfileUpdateSchema.safeParse({
      name: "Tunde Bello",
      username: "tunde_ops",
      linkedin: "https://linkedin.com/in/tunde",
    });
    expect(ok.success).toBe(true);

    const invalidHandle = mobileProfileUpdateSchema.safeParse({
      username: "bad handle with spaces!",
    });
    expect(invalidHandle.success).toBe(false);
  });

  it("validates venture update and document attachment schemas", () => {
    const updateOk = mobileUpdateVentureSchema.safeParse({
      action: "submit_for_review",
    });
    expect(updateOk.success).toBe(true);

    const docOk = mobileAttachDocumentSchema.safeParse({
      title: "Seed Pitch Deck",
      docType: "pitch_deck",
      storagePath: "ventures/123/deck.pdf",
    });
    expect(docOk.success).toBe(true);

    const badDocUrl = mobileAttachDocumentSchema.safeParse({
      title: "Unsafe Link",
      externalUrl: "http://insecure.example.com/file.pdf",
    });
    expect(badDocUrl.success).toBe(false);
  });
});

describe("DOT Mobile native deep-link route mapper", () => {
  it("maps custom schemes and official web links to Expo Router destinations", () => {
    expect(resolveNativeDeepLinkPath("dot://dashboard")).toBe("/(tabs)");
    expect(resolveNativeDeepLinkPath("dot://build/ventures/new")).toBe("/venture/new");
    expect(resolveNativeDeepLinkPath("cv.dotlive.app://dot-build-programme")).toBe(
      "/programme/dot-build-2027",
    );
    expect(resolveNativeDeepLinkPath("https://www.dotlive.cv/scholarship")).toBe(
      "/programme/dot-build-2027",
    );
    expect(resolveNativeDeepLinkPath("https://www.dotlive.cv/findr")).toBe("/(tabs)/network");
    expect(resolveNativeDeepLinkPath("dot://auth-callback?next=/build")).toBe("/(tabs)/build");
    expect(
      resolveNativeDeepLinkPath(
        "https://www.dotlive.cv/build/ventures/11111111-2222-4333-8444-555555555555",
      ),
    ).toBe("/venture/11111111-2222-4333-8444-555555555555");
    expect(resolveNativeDeepLinkPath("dot-staging://auth-callback?code=abc&next=/griot")).toBe(
      "/griot",
    );
    expect(resolveNativeDeepLinkPath("https://www.dotlive.cv/reset-password")).toBe(
      "/(auth)/sign-in",
    );
  });

  it("rejects untrusted external origins and unknown schemes", () => {
    expect(resolveNativeDeepLinkPath("https://evil.example.com/dashboard")).toBeNull();
    expect(resolveNativeDeepLinkPath("javascript://dashboard")).toBeNull();
  });
});

describe("DOT Mobile GRIOT evaluator & priority actions", () => {
  it("honestly evaluates disabled, unconfigured, and ready GRIOT states", () => {
    expect(evaluateGriotConfig({}, false).state).toBe("disabled");
    expect(evaluateGriotConfig({}, true).state).toBe("not_configured");
    expect(
      evaluateGriotConfig(
        { GRIOT_API_BASE_URL: "http://insecure.example.com", GRIOT_API_KEY: "secret" },
        true,
      ).state,
    ).toBe("not_configured");
    expect(
      evaluateGriotConfig(
        { GRIOT_API_BASE_URL: "https://api.griot.example.com", GRIOT_API_KEY: "key_live_123" },
        true,
      ).state,
    ).toBe("ready");
  });

  it("derives real priority actions without fabricating fake milestones", () => {
    const actions = buildMobilePriorityActions({
      profile: {
        id: "u1",
        dotId: "DOT-001",
        name: "Amara",
        username: "amara",
        email: "amara@example.com",
        phone: null,
        avatarUrl: null,
        bio: null,
        location: "Lagos",
        industry: "Fintech",
        skills: [],
        achievements: [],
        verified: false,
        activeRole: "founder",
        website: null,
        linkedin: null,
        twitter: null,
      },
      ventures: [],
      readinessScore: null,
      dotBuild: {
        schemaReady: false,
        enrolled: false,
        applicationStatus: null,
        entryRoute: null,
        deliverablesCompleted: 0,
        deliverablesTotal: 0,
        entitlementsActive: 0,
        entitlementsTotal: 0,
        statedPackageValueUsd: 100000,
      },
      communitiesCount: 0,
    });

    expect(actions[0]?.id).toBe("create-first-venture");
    expect(actions.some((a) => a.id === "complete-builder-profile")).toBe(true);
    expect(actions.some((a) => a.id === "explore-dot-build-2027")).toBe(true);

    const prompts = buildContextualGriotPrompts({
      activeRole: "founder",
      primaryVentureName: "VeloPay",
      primaryVentureStage: "MVP",
      industry: "Fintech",
    });
    expect(prompts[0]).toContain("VeloPay");
  });
});
