/**
 * Single source of truth for the product identity (user-facing branding only).
 *
 * Architecture:
 *   Avantage Group  — parent organisation
 *   DOT             — technology & product ecosystem
 *   BUILD by DOT    — venture-building & execution application (THIS application)
 *   PING by DOT     — communication & distribution application
 *   GRIOT AI        — AI product within the wider Avantage ecosystem
 *   AURION          — financial infrastructure within the wider ecosystem
 *
 * IMPORTANT: this module only drives *display* strings. Internal identifiers
 * (database tables, `dot_id`, `dot-*` storage keys, `/api/v1/*` namespaces,
 * `x-dot-*` signed headers, bundle IDs, `cv.dotlive.app`, domains, repo and
 * package names) are intentionally NOT derived from here and must not be renamed
 * without a documented migration and explicit approval.
 */

export const BRAND = {
  /** The application's primary visible name. */
  appName: "BUILD",
  /** Full endorsed product designation. */
  appFullName: "BUILD by DOT",
  /** Endorsement line shown beside / under the wordmark. */
  endorsement: "by DOT",
  /** Short descriptor for metadata. */
  category: "Venture Building & Capital Platform",
  promise: "Build better. Build faster.",
  /** Technology & product ecosystem behind the application. */
  ecosystemName: "DOT",
  /** Parent organisation. */
  parentName: "Avantage Group",
  /** PWA identity. */
  pwa: {
    name: "BUILD by DOT",
    shortName: "BUILD",
  },
} as const;

export type EcosystemProductStatus = "this-app" | "connected" | "powers-build" | "separate";

export interface EcosystemProduct {
  id: "build" | "ping" | "griot" | "aurion";
  /** Display name including endorsement where applicable. */
  name: string;
  /** What the product is, in one line. */
  role: string;
  /** Honest relationship to BUILD (never implies an integration that does not exist). */
  relationship: string;
  status: EcosystemProductStatus;
}

/**
 * Ecosystem directory. This is informational product-switching content — it does
 * not merge applications and does not claim availability beyond what is wired.
 */
export const ECOSYSTEM_PRODUCTS: readonly EcosystemProduct[] = [
  {
    id: "build",
    name: "BUILD by DOT",
    role: "Venture building & execution application",
    relationship: "You are here",
    status: "this-app",
  },
  {
    id: "ping",
    name: "PING by DOT",
    role: "Communication & distribution application",
    relationship: "Separate app. Link your PING identity in BUILD settings to receive alerts and open conversations.",
    status: "connected",
  },
  {
    id: "griot",
    name: "GRIOT AI",
    role: "AI assistance across the Avantage ecosystem",
    relationship: "Available inside BUILD where enabled for your account.",
    status: "powers-build",
  },
  {
    id: "aurion",
    name: "AURION",
    role: "Financial infrastructure",
    relationship: "Powers BUILD Wallet rails. Legal and settlement scope is governed by AURION.",
    status: "powers-build",
  },
] as const;

/** Page-title helper: `Title — BUILD`. */
export function pageTitle(title: string): string {
  return `${title} — ${BRAND.appName}`;
}
