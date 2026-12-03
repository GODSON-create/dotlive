import { describe, expect, it } from "vitest";
import {
  dotBuildWaitlistSchema,
  generateDotBuildReferenceCode,
} from "./dot-build-waitlist";

describe("DOT BUILD 2027 waitlist contracts", () => {
  it("validates a complete free waitlist submission", () => {
    const parsed = dotBuildWaitlistSchema.safeParse({
      fullName: "Adaeze Okafor",
      email: "adaeze@agrogrid.africa",
      phoneOrWhatsapp: "+2348012345678",
      country: "Nigeria",
      city: "Lagos",
      builderRole: "founder",
      ventureName: "AgroGrid Systems",
      industry: "Agriculture & Food Systems",
      ventureStage: "prototype_mvp",
      problemAndSolution:
        "We help smallholder cold-chain cooperatives reduce post-harvest spoilage using solar-monitored modular crates.",
      resourcePriorities: [
        "GRIOT AI & AI tools",
        "Customer, supplier, partner & investor access",
      ],
      websiteOrLink: "https://agrogrid.africa",
      acknowledgedTerms: true,
      companyFaxTrap: "",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects submissions when programme terms are not acknowledged", () => {
    const parsed = dotBuildWaitlistSchema.safeParse({
      fullName: "Kwame Mensah",
      email: "kwame@example.com",
      country: "Ghana",
      builderRole: "technical_builder",
      industry: "Artificial Intelligence",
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
      industry: "Artificial Intelligence",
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
