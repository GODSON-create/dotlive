/**
 * Deep-link validator, builder, and auth-resume storage for Ping -> DOT discovery (Part B3).
 *
 * Security invariants:
 * - Strictly allowlists internal DOT application paths (blocks open redirects, protocol-relative URLs, javascript:).
 * - Never puts auth tokens in query parameters or client logs.
 * - Preserves referral attribution (`ref`, `campaign`) cleanly across sign-in and registration.
 */

const ALLOWED_DEEP_LINK_PREFIXES = [
  "/dashboard",
  "/build",
  "/dot-build-programme",
  "/dot-build",
  "/build-2027",
  "/findr",
  "/venture/",
  "/wallet",
  "/invest",
  "/challenge",
  "/explore-communities",
  "/join/",
  "/scholarship",
  "/vantage",
  "/pitchathons",
  "/sessions",
] as const;

const PENDING_NEXT_STORAGE_KEY = "dot-pending-deep-link";

export function sanitizeInternalDestination(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, "https://dot.local");
    if (parsed.origin !== "https://dot.local") return null;
    const allowed = ALLOWED_DEEP_LINK_PREFIXES.some(
      (prefix) =>
        parsed.pathname === prefix.replace(/\/$/, "") ||
        parsed.pathname.startsWith(prefix),
    );
    if (!allowed) return null;
    // Strip any accidental token-like params before storing or redirecting
    for (const key of ["token", "access_token", "refresh_token", "code", "secret"]) {
      parsed.searchParams.delete(key);
    }
    const qs = parsed.searchParams.toString();
    return qs ? `${parsed.pathname}?${qs}` : parsed.pathname;
  } catch {
    return null;
  }
}

export function buildPingDeepLink(params: {
  origin: string;
  destination: string;
  campaign?: string;
}): string {
  const safePath = sanitizeInternalDestination(params.destination) ?? "/dashboard";
  const url = new URL(safePath, params.origin);
  url.searchParams.set("ref", "ping");
  if (params.campaign) {
    url.searchParams.set("campaign", params.campaign.slice(0, 64));
  }
  return url.toString();
}

export function storePendingDeepLink(path: string | null | undefined) {
  if (typeof window === "undefined") return;
  const safe = sanitizeInternalDestination(path);
  if (!safe) return;
  try {
    sessionStorage.setItem(PENDING_NEXT_STORAGE_KEY, safe);
  } catch {
    /* ignore */
  }
}

export function consumePendingDeepLink(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = sanitizeInternalDestination(params.get("next"));
    const fromStorage = sanitizeInternalDestination(
      sessionStorage.getItem(PENDING_NEXT_STORAGE_KEY),
    );
    sessionStorage.removeItem(PENDING_NEXT_STORAGE_KEY);
    return fromQuery ?? fromStorage;
  } catch {
    return null;
  }
}
