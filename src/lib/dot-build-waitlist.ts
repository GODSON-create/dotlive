import { z } from "zod";

export const DOT_BUILD_COHORT = "dot_build_2027" as const;

export const DOT_BUILD_ENTRY_ROUTES = [
  {
    value: "existing_venture",
    code: "Route A",
    label: "Existing Venture Team",
    shortLabel: "Existing Venture",
    description:
      "Founders and active venture teams applying with an industry problem, defined team responsibilities, and a solution to build or automate.",
    feeDisclosure:
      "Free waitlist. If invited to official venture application: $200 (₦300,000 in Nigeria) per venture, not per individual member.",
  },
  {
    value: "individual_builder",
    code: "Route B",
    label: "Individual Builder (Team Matching)",
    shortLabel: "Individual Builder",
    description:
      "Engineers, AI builders, operators, domain specialists, and researchers registering skills & availability to join a matched venture team through mutual consent.",
    feeDisclosure:
      "Free waitlist and free contributor-matching pool. Individual builders are NOT charged the per-venture application fee to be matched.",
  },
] as const;

export type DotBuildEntryRoute = (typeof DOT_BUILD_ENTRY_ROUTES)[number]["value"];

export const DOT_BUILD_INDUSTRIES = [
  "Energy & Oil and Gas",
  "Manufacturing & Industrial",
  "Agriculture & Food Production",
  "Logistics & Transportation",
  "Healthcare & Life Sciences",
  "Construction & Built Environment",
  "Financial & Business Infrastructure",
  "Warehousing & Storage",
  "Artificial Intelligence & Software",
  "Education & Skills",
  "Commerce & Supply Chain",
  "Other Commercial Sector",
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
    description: "Leading a venture or co-founding an industry automation business.",
  },
  {
    value: "technical_builder",
    label: "AI / Software Engineer",
    description: "Building AI workflows, software systems, data pipelines, or hardware.",
  },
  {
    value: "existing_venture_lead",
    label: "Existing Venture Lead",
    description: "Scaling or AI-enabling an operating company or commercial product.",
  },
  {
    value: "innovator_researcher",
    label: "Industry / Domain Specialist",
    description: "Bringing deep sector expertise from operations, engineering, or research.",
  },
  {
    value: "operator",
    label: "Product / Commercial Operator",
    description: "Driving product execution, pilots, distribution, or B2B partnerships.",
  },
] as const;

export type DotBuildRole = (typeof BUILDER_ROLE_OPTIONS)[number]["value"];

export const VENTURE_STAGE_OPTIONS = [
  {
    value: "first_product",
    label: "Problem Validated / Concept",
    description: "Defining the operational workflow, customer pain, and initial product roadmap.",
  },
  {
    value: "prototype_mvp",
    label: "Working Prototype / MVP",
    description: "Building or testing a live AI-enabled workflow with early stakeholders.",
  },
  {
    value: "early_company",
    label: "Active Pilot / Early Company",
    description: "Deployed product with early users, operational pilots, or initial customers.",
  },
  {
    value: "scaling_venture",
    label: "Operating Venture Expanding",
    description: "Existing business introducing AI automation or expanding industry deployment.",
  },
] as const;

export type DotBuildStage = (typeof VENTURE_STAGE_OPTIONS)[number]["value"];

export const BUILDER_EXPERIENCE_OPTIONS = [
  {
    value: "early_builder",
    label: "Early Builder (0–2 yrs)",
    description: "Strong momentum, learning fast through hands-on projects.",
  },
  {
    value: "mid_level",
    label: "Practitioner (2–5 yrs)",
    description: "Shipped products, operational systems, or commercial projects.",
  },
  {
    value: "senior_operator",
    label: "Senior Builder / Specialist (5+ yrs)",
    description: "Deep engineering, industry operations, or venture execution record.",
  },
  {
    value: "repeat_founder",
    label: "Founder / Executive Lead",
    description: "Prior experience leading teams, P&L, or technical organisations.",
  },
] as const;

export type BuilderExperienceLevel = (typeof BUILDER_EXPERIENCE_OPTIONS)[number]["value"];

export const BUILDER_SKILL_OPTIONS = [
  "AI & LLM Systems",
  "Full-Stack Engineering",
  "Backend & Cloud Infrastructure",
  "Data Engineering & Analytics",
  "Mobile Development",
  "Industrial IoT & Hardware",
  "Product Design (UI/UX)",
  "Product Management",
  "Industry Operations & Process",
  "B2B Sales & Commercialisation",
  "Finance & Business Modelling",
  "Supply Chain & Logistics Ops",
] as const;

export const RESOURCE_PRIORITY_OPTIONS = [
  "DOT BUILD practical curriculum ($10,000 stated value)",
  "GRIOT AI Premium (3 months)",
  "Google AI Pro individual subscription (3 months)",
  "Industry experts & sector specialists",
  "Avantage builder & product execution support",
  "DOT & Ping visibility & distribution",
  "Conditional physical hub, internet & equipment access",
  "Team matching with complementary builders",
] as const;

export const dotBuildWaitlistSchema = z.object({
  entryRoute: z.enum(["existing_venture", "individual_builder"]).default("existing_venture"),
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
  experienceLevel: z
    .enum(["early_builder", "mid_level", "senior_operator", "repeat_founder"])
    .optional(),
  weeklyAvailabilityHours: z.number().int().min(5).max(80).optional(),
  skills: z.array(z.string().trim().min(2).max(80)).max(8).default([]),
  ventureName: z.string().trim().max(140).optional().or(z.literal("")),
  teamSize: z.number().int().min(1).max(50).optional(),
  teamRolesSummary: z.string().trim().max(400).optional().or(z.literal("")),
  industry: z.string().trim().min(2, "Select an industry").max(80),
  ventureStage: z.enum(["first_product", "prototype_mvp", "early_company", "scaling_venture"]),
  problemAndSolution: z
    .string()
    .trim()
    .min(20, "Share at least 20 characters describing the operational problem or builder focus")
    .max(2000, "Keep your summary under 2,000 characters"),
  resourcePriorities: z.array(z.string().trim().min(2).max(120)).max(5).default([]),
  websiteOrLink: z
    .string()
    .trim()
    .max(300)
    .refine(
      (v) => {
        if (!v) return true;
        try {
          const parsed = new URL(v);
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Enter a valid http(s) URL" },
    )
    .optional()
    .or(z.literal("")),
  acknowledgedTerms: z.boolean().refine((val) => val === true, {
    message: "Please confirm the DOT BUILD 2027 waitlist, fee, and matching terms",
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
