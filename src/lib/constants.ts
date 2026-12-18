// DOT platform constants

/**
 * Legacy NGN rate retained only for non-checkout historical display compatibility.
 * Live Paystack checkout reads dynamic pricing strictly from server-side `wallet_settings`.
 */
export const DOT_RATE_NGN = 15;
export const MIN_DEPOSIT_DOT = 200;

export function dotToNaira(dot: number): number {
  return Math.round(dot * DOT_RATE_NGN);
}

export function formatNaira(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDot(dot: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(dot);
}

export function formatUsdCompact(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * DOT founder progression stages.
 * DOT Learn has been removed (education and media distribution live on Ping).
 */
export const JOURNEY_STAGES = [
  "Assess",
  "Build",
  "Validate",
  "Pitch",
  "Fund",
  "Scale",
] as const;

export type JourneyStage = (typeof JOURNEY_STAGES)[number];

export const VENTURE_STAGES = [
  "Idea",
  "Prototype",
  "MVP",
  "Early Traction",
  "Growth",
  "Scale",
] as const;

export type VentureStage = (typeof VENTURE_STAGES)[number];

export type AppRole =
  | "founder"
  | "builder"
  | "vendor"
  | "community_leader"
  | "investor"
  | "capital_partner"
  | "admin"
  | "super_admin"
  | "moderator";

export const ROLE_LABELS: Record<AppRole, string> = {
  founder: "Founder",
  builder: "Builder",
  vendor: "Vendor",
  community_leader: "Community Leader",
  investor: "Investor",
  capital_partner: "Capital Partner",
  admin: "Admin",
  super_admin: "Super Admin",
  moderator: "Moderator",
};

/**
 * Roles a member may self-assign directly.
 * SECURITY (SEC-01): `investor`, `capital_partner`, `admin`, `super_admin`, and `moderator`
 * are intentionally excluded so elevated workspaces and investor-scoped data require
 * server-side verification, KYC/eligibility, or admin approval.
 */
export const SELF_ASSIGNABLE_ROLES: AppRole[] = [
  "founder",
  "builder",
  "vendor",
  "community_leader",
];

export const APPROVAL_REQUIRED_ROLES: AppRole[] = [
  "investor",
  "capital_partner",
];

export const PROTECTED_ROLES: AppRole[] = [
  "investor",
  "capital_partner",
  "moderator",
  "admin",
  "super_admin",
];

export const INDUSTRIES = [
  "Agriculture",
  "Fintech",
  "Health",
  "Climate & Energy",
  "Commerce",
  "Logistics",
  "Infrastructure",
  "Media",
  "SaaS",
  "AI & Data",
  "Other",
] as const;

export const WORK_CATEGORIES = [
  "Graphics",
  "Website/App Development",
  "Content",
  "Marketing",
  "AI Services",
  "Operations",
  "Sales",
  "Customer Support",
  "Design",
  "Finance",
] as const;

export type WorkCategory = (typeof WORK_CATEGORIES)[number];

export const ORDER_STATUS_META: Record<string, { label: string; tone: string }> = {
  in_progress: { label: "In progress", tone: "text-gold" },
  delivered: { label: "Delivered", tone: "text-primary" },
  completed: { label: "Completed", tone: "text-primary" },
  cancelled: { label: "Cancelled", tone: "text-destructive" },
};

export const AFRICAN_COUNTRIES = [
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "Egypt",
  "Rwanda",
  "Tanzania",
  "Uganda",
  "Senegal",
  "Côte d'Ivoire",
  "Ethiopia",
  "Other",
] as const;
