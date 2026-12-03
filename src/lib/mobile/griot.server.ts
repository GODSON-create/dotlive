/**
 * Server-only evaluator & authenticated proxy for the external GRIOT AI service.
 *
 * Security & honesty invariants:
 * - Never embeds AI provider keys in client/mobile bundles.
 * - Never fabricates simulated AI responses when GRIOT credentials are unconfigured.
 * - Respects the `griot_enabled` platform feature flag.
 */

export interface GriotConfigStatus {
  enabled: boolean;
  configured: boolean;
  state: "disabled" | "not_configured" | "ready";
  baseUrl: string | null;
  apiKey: string | null;
  message: string;
}

export function evaluateGriotConfig(
  env: Record<string, string | undefined>,
  featureEnabled: boolean,
): GriotConfigStatus {
  if (!featureEnabled) {
    return {
      enabled: false,
      configured: false,
      state: "disabled",
      baseUrl: null,
      apiKey: null,
      message:
        "GRIOT AI is currently gated behind the griot_enabled platform flag. Context-aware assistance activates once GRIOT service credentials are connected.",
    };
  }

  const baseUrl = env.GRIOT_API_BASE_URL?.trim() || "";
  const apiKey = env.GRIOT_API_KEY?.trim() || "";

  let validUrl = false;
  if (baseUrl) {
    try {
      const parsed = new URL(baseUrl);
      validUrl = parsed.protocol === "https:";
    } catch {
      validUrl = false;
    }
  }

  if (!validUrl || !apiKey) {
    return {
      enabled: true,
      configured: false,
      state: "not_configured",
      baseUrl: null,
      apiKey: null,
      message:
        "GRIOT AI service endpoint (GRIOT_API_BASE_URL & GRIOT_API_KEY) is not configured on this server yet.",
    };
  }

  return {
    enabled: true,
    configured: true,
    state: "ready",
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey,
    message: "GRIOT AI builder companion is connected and ready.",
  };
}

export function buildContextualGriotPrompts(input: {
  activeRole: string | null;
  primaryVentureName: string | null;
  primaryVentureStage: string | null;
  industry: string | null;
}): string[] {
  if (input.primaryVentureName) {
    const stage = input.primaryVentureStage || "Idea";
    return [
      `Stress-test the business model for ${input.primaryVentureName} (${stage} stage)`,
      `Draft a 14-day customer validation sprint for ${input.primaryVentureName}`,
      `Identify key AI automation opportunities in ${input.industry || "my sector"}`,
      `Outline the top 5 investor readiness milestones to reach next stage`,
    ];
  }

  if (input.activeRole === "builder") {
    return [
      `Help me position my technical profile to join a high-growth venture team`,
      `Suggest 3 AI-enabled industry problems worth solving in ${input.industry || "Africa"}`,
      `Build a 30-day portfolio plan to demonstrate venture execution skills`,
    ];
  }

  return [
    `Help me identify a high-conviction industry bottleneck to automate`,
    `Turn my startup idea into a structured problem, customer, and revenue model`,
    `Create a practical 90-day MVP roadmap for a lean founding team`,
  ];
}
