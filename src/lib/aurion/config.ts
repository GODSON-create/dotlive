/**
 * Server-only configuration evaluator for the future AURION integration.
 *
 * Canonical reference: AURION Lovable project `1520b79a-7246-4df9-97ed-696c6324db6b`.
 * No AURION repository or API endpoint contract has been verified yet in Phase 1.
 * Therefore this module never invents URLs, secrets, or fallback financial data.
 */

export const AURION_PROJECT_REFERENCE = "1520b79a-7246-4df9-97ed-696c6324db6b" as const;

export const AURION_ENV_VARS = [
  "AURION_API_BASE_URL",
  "AURION_SERVICE_TOKEN",
  "AURION_WEBHOOK_SECRET",
] as const;

export type AurionEnvVar = (typeof AURION_ENV_VARS)[number];

export type AurionConfigState =
  | "disabled"
  | "not_configured"
  | "partially_configured"
  | "invalid"
  | "configured_awaiting_contract";

export interface AurionConfigStatus {
  projectRef: typeof AURION_PROJECT_REFERENCE;
  state: AurionConfigState;
  present: Record<AurionEnvVar, boolean>;
  problems: string[];
}

export function evaluateAurionConfig(
  env: Record<string, string | undefined>,
  featureEnabled: boolean,
): AurionConfigStatus {
  const present = Object.fromEntries(
    AURION_ENV_VARS.map((k) => [k, Boolean(env[k]?.trim())]),
  ) as Record<AurionEnvVar, boolean>;

  if (!featureEnabled) {
    return {
      projectRef: AURION_PROJECT_REFERENCE,
      state: "disabled",
      present,
      problems: ["AURION integration is feature-flagged off in Phase 1."],
    };
  }

  const presentCount = Object.values(present).filter(Boolean).length;
  if (presentCount === 0) {
    return {
      projectRef: AURION_PROJECT_REFERENCE,
      state: "not_configured",
      present,
      problems: ["AURION server credentials are not configured."],
    };
  }

  const problems: string[] = [];
  for (const key of AURION_ENV_VARS) {
    if (!present[key]) problems.push(`${key} is missing.`);
  }

  if (present.AURION_API_BASE_URL) {
    try {
      const parsed = new URL(env.AURION_API_BASE_URL!.trim());
      if (parsed.protocol !== "https:") {
        problems.push("AURION_API_BASE_URL must use https.");
      }
    } catch {
      problems.push("AURION_API_BASE_URL is not a valid URL.");
    }
  }

  if (present.AURION_WEBHOOK_SECRET && env.AURION_WEBHOOK_SECRET!.trim().length < 32) {
    problems.push("AURION_WEBHOOK_SECRET must be at least 32 characters.");
  }

  if (presentCount < AURION_ENV_VARS.length) {
    return {
      projectRef: AURION_PROJECT_REFERENCE,
      state: "partially_configured",
      present,
      problems,
    };
  }

  if (problems.length > 0) {
    return {
      projectRef: AURION_PROJECT_REFERENCE,
      state: "invalid",
      present,
      problems,
    };
  }

  return {
    projectRef: AURION_PROJECT_REFERENCE,
    state: "configured_awaiting_contract",
    present,
    problems: [
      "AURION API endpoints have not been verified yet; live financial calls remain blocked until Phase 3 contract verification.",
    ],
  };
}
