import { z } from "zod";

/**
 * Shared DOT Mobile API Contracts, Domain Constants & Deep-Link Mapper.
 * Pure TypeScript + Zod — zero DOM, browser, or Node-only imports so both
 * the TanStack Start REST backend and the Expo React Native app consume the
 * exact same types and validation rules.
 */

export const DOT_MOBILE_API_VERSION = "2026-12-v1" as const;

export const MOBILE_SELF_ASSIGNABLE_ROLES = [
  "founder",
  "builder",
  "community_leader",
  "vendor",
] as const;

export type MobileSelfAssignableRole = (typeof MOBILE_SELF_ASSIGNABLE_ROLES)[number];

export const MOBILE_ALL_ROLES = [
  "founder",
  "builder",
  "vendor",
  "community_leader",
  "investor",
  "capital_partner",
  "moderator",
  "admin",
  "super_admin",
] as const;

export type MobileAppRole = (typeof MOBILE_ALL_ROLES)[number];

export const BUILDER_OBJECTIVES = [
  {
    id: "create_venture",
    title: "Create a venture",
    subtitle: "Shape an idea into a structured, investable business",
    defaultRole: "founder" as MobileSelfAssignableRole,
  },
  {
    id: "join_venture",
    title: "Join a venture team",
    subtitle: "Find cofounders, builders, and high-conviction teams",
    defaultRole: "builder" as MobileSelfAssignableRole,
  },
  {
    id: "develop_skills",
    title: "Develop builder skills",
    subtitle: "Follow practical venture, AI, and product playbooks",
    defaultRole: "builder" as MobileSelfAssignableRole,
  },
  {
    id: "explore_opportunities",
    title: "Explore opportunities",
    subtitle: "Discover programmes, ventures, communities, and partners",
    defaultRole: "founder" as MobileSelfAssignableRole,
  },
] as const;

export type BuilderObjectiveId = (typeof BUILDER_OBJECTIVES)[number]["id"];

export const EXPERIENCE_LEVELS = [
  { id: "explorer", label: "Exploring ideas", description: "New to venture building" },
  {
    id: "first_time",
    label: "First-time builder",
    description: "Shipping first product or venture",
  },
  { id: "operator", label: "Experienced operator", description: "Led teams, products, or growth" },
  {
    id: "repeat_founder",
    label: "Repeat founder",
    description: "Previously founded or scaled ventures",
  },
] as const;

export type ExperienceLevelId = (typeof EXPERIENCE_LEVELS)[number]["id"];

export const MOBILE_INDUSTRIES = [
  "AI & Data",
  "Fintech",
  "Agriculture",
  "Health",
  "Commerce",
  "Logistics",
  "Climate & Energy",
  "Infrastructure",
  "SaaS",
  "Media",
  "Other",
] as const;

export const MOBILE_SKILLS_CATALOG = [
  "Software Engineering",
  "AI / ML Engineering",
  "Product Design",
  "Product Management",
  "Growth & Marketing",
  "Sales & Partnerships",
  "Operations",
  "Finance & Strategy",
  "Data Science",
  "Hardware / IoT",
  "Legal & Compliance",
  "Community Building",
] as const;

export const MOBILE_VENTURE_STAGES = [
  "Idea",
  "Prototype",
  "MVP",
  "Early Traction",
  "Growth",
  "Scale",
] as const;

export type MobileVentureStage = (typeof MOBILE_VENTURE_STAGES)[number];

export const mobileOnboardingInputSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.-]{3,30}$/, "Use 3–30 letters, numbers, dots, hyphens, or underscores")
    .optional()
    .nullable()
    .or(z.literal("")),
  location: z.string().trim().max(120).optional().nullable(),
  industry: z.string().trim().max(80).optional().nullable(),
  bio: z.string().trim().max(400).optional().nullable(),
  skills: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  objective: z
    .enum(["create_venture", "join_venture", "develop_skills", "explore_opportunities"])
    .default("create_venture"),
  experienceLevel: z
    .enum(["explorer", "first_time", "operator", "repeat_founder"])
    .default("first_time"),
  roles: z.array(z.enum(MOBILE_SELF_ASSIGNABLE_ROLES)).min(1).max(4).default(["founder"]),
  ventureName: z.string().trim().max(120).optional().nullable(),
  ventureStage: z.enum(MOBILE_VENTURE_STAGES).optional().nullable(),
});

export type MobileOnboardingInput = z.infer<typeof mobileOnboardingInputSchema>;

export const mobileCreateVentureSchema = z.object({
  name: z.string().trim().min(2, "Venture name must be at least 2 characters").max(120),
  sector: z.string().trim().min(2, "Select a primary industry").max(80),
  stage: z.enum(MOBILE_VENTURE_STAGES).default("Idea"),
  tagline: z.string().trim().max(180).optional().nullable(),
  description: z.string().trim().max(2400).optional().nullable(),
  businessModel: z.string().trim().max(1200).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  websiteUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .refine((v) => !v || /^https:\/\/[a-z0-9.-]+/i.test(v), "Website must start with https://"),
});

export type MobileCreateVentureInput = z.infer<typeof mobileCreateVentureSchema>;

export const mobileUpdateVentureSchema = z.object({
  action: z.enum(["update", "submit_for_review"]).default("update"),
  name: z.string().trim().min(2, "Venture name must be at least 2 characters").max(120).optional(),
  sector: z.string().trim().min(2).max(80).optional(),
  stage: z.enum(MOBILE_VENTURE_STAGES).optional(),
  tagline: z.string().trim().max(180).optional().nullable(),
  description: z.string().trim().max(2400).optional().nullable(),
  businessModel: z.string().trim().max(1200).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  websiteUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .refine((v) => !v || /^https:\/\/[a-z0-9.-]+/i.test(v), "Website must start with https://"),
});

export type MobileUpdateVentureInput = z.infer<typeof mobileUpdateVentureSchema>;

export const mobileAttachDocumentSchema = z.object({
  title: z.string().trim().min(2, "Enter a document title").max(160),
  docType: z
    .enum(["pitch_deck", "financials", "traction_evidence", "incorporation", "other"])
    .default("other"),
  visibility: z.enum(["public", "investor", "private"]).default("investor"),
  storagePath: z.string().trim().max(500).optional().nullable(),
  externalUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine(
      (v) => !v || /^https:\/\/[a-z0-9.-]+/i.test(v),
      "Document URL must start with https://",
    ),
  mimeType: z.string().trim().max(120).optional().nullable(),
  sizeBytes: z.number().int().nonnegative().max(50_000_000).optional().nullable(),
});

export type MobileAttachDocumentInput = z.infer<typeof mobileAttachDocumentSchema>;

export const mobileProfileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.-]{3,30}$/, "Use 3–30 letters, numbers, dots, hyphens, or underscores")
    .optional()
    .nullable()
    .or(z.literal("")),
  bio: z.string().trim().max(400).optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  industry: z.string().trim().max(80).optional().nullable(),
  skills: z.array(z.string().trim().min(1).max(60)).max(16).optional(),
  website: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .refine((v) => !v || /^https:\/\/[a-z0-9.-]+/i.test(v), "Website must start with https://"),
  linkedin: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .refine(
      (v) => !v || /^https:\/\/[a-z0-9.-]+/i.test(v),
      "LinkedIn URL must start with https://",
    ),
  activeRole: z.enum(MOBILE_ALL_ROLES).optional(),
});

export type MobileProfileUpdateInput = z.infer<typeof mobileProfileUpdateSchema>;

export const mobileGriotPromptSchema = z.object({
  prompt: z.string().trim().min(2, "Ask GRIOT a question").max(2000),
  contextType: z
    .enum(["general", "venture", "learning", "research", "planning"])
    .default("general"),
  ventureId: z.string().uuid().optional().nullable(),
});

export type MobileGriotPromptInput = z.infer<typeof mobileGriotPromptSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Response DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface MobileUserProfileDto {
  id: string;
  dotId: string;
  name: string | null;
  username: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
  industry: string | null;
  skills: string[];
  achievements: string[];
  verified: boolean;
  activeRole: MobileAppRole | null;
  website: string | null;
  linkedin: string | null;
  twitter: string | null;
}

export interface MobileVentureSummaryDto {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  sector: string;
  stage: string;
  lifecycleStatus: string;
  country: string | null;
  city: string | null;
  myRole: string;
  canEdit: boolean;
  canSubmit: boolean;
  updatedAt: string;
}

export interface MobileVentureDetailResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  venture: MobileVentureSummaryDto & {
    description: string | null;
    businessModel: string | null;
    websiteUrl: string | null;
    reviewFeedback: string | null;
    submittedAt: string | null;
    publishedAt: string | null;
    canManageTeam: boolean;
    isEditableStatus: boolean;
  };
  members: Array<{
    id: string;
    userId: string;
    name: string;
    dotId: string | null;
    role: string;
    title: string | null;
    status: string;
  }>;
  documents: Array<{
    id: string;
    title: string;
    docType: string;
    visibility: string;
    storagePath: string | null;
    externalUrl: string | null;
    mimeType: string | null;
    createdAt: string;
  }>;
  metrics: Array<{
    id: string;
    periodLabel: string;
    customersCount: number | null;
    monthlyRevenueUsd: number | null;
    operatingMetricLabel: string | null;
    operatingMetricValue: string | null;
    tractionSummary: string | null;
  }>;
}

export interface MobilePriorityActionDto {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetRoute: string;
  category: "venture" | "readiness" | "profile" | "programme" | "network" | "learn";
  priority: "high" | "normal";
}

export interface MobileOpportunityDto {
  id: string;
  kind: "programme" | "event" | "pitchathon" | "venture";
  title: string;
  subtitle: string;
  badge: string;
  dateLabel: string | null;
  targetRoute: string;
}

export interface MobileDotBuildSummaryDto {
  schemaReady: boolean;
  enrolled: boolean;
  applicationStatus: string | null;
  entryRoute: string | null;
  deliverablesCompleted: number;
  deliverablesTotal: number;
  entitlementsActive: number;
  entitlementsTotal: number;
  statedPackageValueUsd: number;
}

export interface MobileBootstrapResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  profile: MobileUserProfileDto;
  roles: MobileAppRole[];
  activeRole: MobileAppRole | null;
  onboardingCompleted: boolean;
  featureFlags: Record<string, boolean>;
  pingLinked: boolean;
  griotConfigured: boolean;
  stats: {
    venturesCount: number;
    publishedVenturesCount: number;
    readinessScore: number | null;
    communitiesCount: number;
  };
}

export interface MobileHomeResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  profile: MobileUserProfileDto;
  activeRole: MobileAppRole | null;
  roles: MobileAppRole[];
  readiness: {
    score: number | null;
    stage: string;
    assessmentsCount: number;
    trend: number[];
  };
  ventures: MobileVentureSummaryDto[];
  nextActions: MobilePriorityActionDto[];
  opportunities: MobileOpportunityDto[];
  communities: Array<{
    id: string;
    name: string;
    category: string | null;
    city: string | null;
    country: string | null;
  }>;
  dotBuild: MobileDotBuildSummaryDto;
  griot: {
    enabled: boolean;
    configured: boolean;
    statusLabel: string;
    suggestedPrompts: string[];
  };
  pingLinked: boolean;
}

export interface MobileNetworkResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  builders: Array<{
    id: string;
    dotId: string;
    name: string;
    username: string | null;
    headline: string | null;
    industry: string | null;
    location: string | null;
    skills: string[];
    verified: boolean;
    availableForTeam: boolean;
  }>;
  ventures: Array<{
    id: string;
    slug: string;
    name: string;
    tagline: string | null;
    sector: string;
    stage: string;
    country: string | null;
  }>;
  communities: Array<{
    id: string;
    name: string;
    description: string | null;
    category: string | null;
    country: string | null;
    city: string | null;
    referralCode: string;
  }>;
  ping: {
    linked: boolean;
    configured: boolean;
    deepLinkUrl: string | null;
  };
}

export interface MobileLearnResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  recommendedStage: string;
  programs: Array<{
    id: string;
    code: string;
    name: string;
    description: string | null;
    estimatedMinutes: number;
    modulesCount: number;
    completedModulesCount: number;
    enrolled: boolean;
  }>;
  courses: Array<{
    id: string;
    title: string;
    description: string | null;
    category: string | null;
    enrolled: boolean;
  }>;
  certificatesCount: number;
  dotBuildEducationTrack: {
    title: string;
    statedValueUsd: number;
    summary: string;
    modules: string[];
    programmeRoute: string;
  };
}

export interface MobileProfileResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  profile: MobileUserProfileDto;
  roles: MobileAppRole[];
  ventures: MobileVentureSummaryDto[];
  communitiesCount: number;
  certificatesCount: number;
  readinessScore: number | null;
  pingLinked: boolean;
  dotBuild: MobileDotBuildSummaryDto;
}

export interface MobileGriotStatusResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  enabled: boolean;
  configured: boolean;
  state: "disabled" | "not_configured" | "ready";
  message: string;
  capabilities: string[];
  suggestedPrompts: string[];
}

export interface MobileGriotReplyResponse {
  apiVersion: typeof DOT_MOBILE_API_VERSION;
  configured: boolean;
  reply: string | null;
  error?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Deep-Link Route Mapper (Website / Ping / Custom Schemes → Expo Router paths)
// ─────────────────────────────────────────────────────────────────────────────

const NATIVE_DEEP_LINK_MAP: Array<{ match: RegExp; target: string }> = [
  { match: /^\/?(dashboard|home)?$/i, target: "/(tabs)" },
  { match: /^\/?build\/ventures\/new$/i, target: "/venture/new" },
  { match: /^\/?build(\/.*)?$/i, target: "/(tabs)/build" },
  {
    match: /^\/?(dot-build-programme|dot-build|build-2027|scholarship)$/i,
    target: "/programme/dot-build-2027",
  },
  {
    match: /^\/?(findr|network|explore-communities|community|communities)(\/.*)?$/i,
    target: "/(tabs)/network",
  },
  { match: /^\/?(learn|academy)(\/.*)?$/i, target: "/(tabs)/learn" },
  { match: /^\/?(profile|settings)$/i, target: "/(tabs)/profile" },
  { match: /^\/?griot$/i, target: "/griot" },
  { match: /^\/?onboarding$/i, target: "/(onboarding)" },
  { match: /^\/?(auth|reset-password)$/i, target: "/(auth)/sign-in" },
];

const ALLOWED_CUSTOM_SCHEMES = new Set([
  "dot:",
  "dot-staging:",
  "dot-dev:",
  "cv.dotlive.app:",
  "cv.dotlive.app.staging:",
  "cv.dotlive.app.dev:",
  "dotmobile:",
]);

/**
 * Safely converts an incoming URL (`dot://...`, `cv.dotlive.app://...`, or
 * `https://www.dotlive.cv/...`) into an internal Expo Router path.
 * Never returns external or arbitrary paths; strips sensitive auth params.
 */
export function resolveNativeDeepLinkPath(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    let pathname = trimmed;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
      const parsed = new URL(trimmed);
      const scheme = parsed.protocol.toLowerCase();
      if (scheme === "https:" || scheme === "http:") {
        const host = parsed.hostname.toLowerCase();
        if (
          host !== "dotlive.cv" &&
          host !== "www.dotlive.cv" &&
          !host.endsWith(".dotlive.cv") &&
          !host.endsWith(".vercel.app")
        ) {
          return null;
        }
        pathname = parsed.pathname;
      } else if (ALLOWED_CUSTOM_SCHEMES.has(scheme)) {
        const combined = `/${parsed.host}${parsed.pathname}`.replace(/\/+/g, "/");
        if (combined.startsWith("/auth-callback")) {
          const nextParam = parsed.searchParams.get("next");
          return nextParam ? (resolveNativeDeepLinkPath(nextParam) ?? "/(tabs)") : "/(tabs)";
        }
        pathname = combined;
      } else {
        return null;
      }
    }

    const cleaned = pathname.split("?")[0].replace(/\/+$/, "") || "/";

    // Support direct venture workspace links: /build/ventures/<uuid> or /venture/<uuid>
    const ventureDetailMatch = cleaned.match(
      /^\/?(?:build\/ventures|venture)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i,
    );
    if (ventureDetailMatch) {
      return `/venture/${ventureDetailMatch[1]}`;
    }

    for (const entry of NATIVE_DEEP_LINK_MAP) {
      if (entry.match.test(cleaned)) {
        return entry.target;
      }
    }
    return null;
  } catch {
    return null;
  }
}
