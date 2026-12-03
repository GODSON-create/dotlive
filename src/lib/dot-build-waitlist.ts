import { z } from "zod";

export const DOT_BUILD_COHORT = "dot_build_2027" as const;

export const DOT_BUILD_INDUSTRIES = [
  "Artificial Intelligence",
  "Software & Cloud",
  "Agriculture & Food Systems",
  "Healthcare & Life Sciences",
  "Education & Skills",
  "Manufacturing & Industrial",
  "Energy & Climate",
  "Finance & Payments",
  "Logistics & Mobility",
  "Infrastructure & Real Assets",
  "Commerce & Retail",
  "Creative Economy & Media",
  "Other",
] as const;

export const DOT_BUILD_COUNTRIES = [
  "Nigeria",
  "Kenya",
  "South Africa",
  "Ghana",
  "Rwanda",
  "Egypt",
  "Senegal",
  "Côte d'Ivoire",
  "Tanzania",
  "Uganda",
  "Morocco",
  "Ethiopia",
  "Cameroon",
  "Zambia",
  "Botswana",
  "Namibia",
  "Mauritius",
  "Cabo Verde",
  "United Kingdom",
  "United States",
  "Canada",
  "United Arab Emirates",
  "Other",
] as const;

export const BUILDER_ROLE_OPTIONS = [
  {
    value: "founder",
    label: "Founder / Co-Founder",
    description: "Building or launching a venture and leading execution.",
  },
  {
    value: "technical_builder",
    label: "Technical Builder / Engineer",
    description: "Developing software, AI, hardware, or technical systems.",
  },
  {
    value: "existing_venture_lead",
    label: "Existing Venture Lead",
    description: "Taking an operating company or product to its next stage.",
  },
  {
    value: "innovator_researcher",
    label: "Innovator / Problem-Solver",
    description: "Turning domain expertise or research into a practical solution.",
  },
  {
    value: "operator",
    label: "Operator / Product Lead",
    description: "Driving product delivery, operations, or commercial growth.",
  },
] as const;

export type DotBuildRole = (typeof BUILDER_ROLE_OPTIONS)[number]["value"];

export const VENTURE_STAGE_OPTIONS = [
  {
    value: "first_product",
    label: "Developing First Product",
    description: "Validating the problem and shaping your initial solution.",
  },
  {
    value: "prototype_mvp",
    label: "Prototype / Early MVP",
    description: "Building or testing a working product with early users.",
  },
  {
    value: "early_company",
    label: "Early-Stage Company",
    description: "Live solution with initial users, pilots, or early revenue.",
  },
  {
    value: "scaling_venture",
    label: "Next-Stage Venture",
    description: "Established product ready to expand execution and market reach.",
  },
] as const;

export type DotBuildStage = (typeof VENTURE_STAGE_OPTIONS)[number]["value"];

export const RESOURCE_PRIORITY_OPTIONS = [
  "Practical education & specialist training",
  "One-on-one educational & technical support",
  "GRIOT AI & AI tools",
  "Computing, software & tech infrastructure",
  "DOT hubs, facilities & equipment",
  "Mentorship & expert guidance",
  "Visibility via Ping & ARISE exposure",
  "Customer, supplier, partner & investor access",
] as const;

export const dotBuildWaitlistSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email address").max(254),
  phoneOrWhatsapp: z.string().trim().max(40).optional().or(z.literal("")),
  country: z.string().trim().min(2, "Select your country").max(80),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  builderRole: z.enum([
    "founder",
    "technical_builder",
    "operator",
    "innovator_researcher",
    "existing_venture_lead",
  ]),
  ventureName: z.string().trim().max(140).optional().or(z.literal("")),
  industry: z.string().trim().min(2, "Select an industry").max(80),
  ventureStage: z.enum([
    "first_product",
    "prototype_mvp",
    "early_company",
    "scaling_venture",
  ]),
  problemAndSolution: z
    .string()
    .trim()
    .min(20, "Share at least 20 characters describing what you are building")
    .max(2000, "Keep your summary under 2,000 characters"),
  resourcePriorities: z.array(z.string().trim().min(2).max(100)).max(5).default([]),
  websiteOrLink: z.string().trim().max(300).optional().or(z.literal("")),
  acknowledgedTerms: z
    .boolean()
    .refine((val) => val === true, {
      message: "Please confirm the DOT BUILD 2027 waitlist and application terms",
    }),
  /** Silent anti-automation honeypot — must remain empty */
  companyFaxTrap: z.string().max(120).optional().or(z.literal("")),
});

export type DotBuildWaitlistInput = z.infer<typeof dotBuildWaitlistSchema>;

/**
 * Generates a deterministic-format human-readable reference code `DB27-XXXXXX`.
 */
export function generateDotBuildReferenceCode(seedBytes?: Uint8Array): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(6);
  if (seedBytes && seedBytes.length >= 6) {
    bytes.set(seedBytes.slice(0, 6));
  } else if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i]! % alphabet.length];
  }
  return `DB27-${suffix}`;
}
