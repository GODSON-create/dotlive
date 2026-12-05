import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { DEFAULT_FEATURE_FLAGS, resolveFeatureFlags, type FeatureFlags } from "@/lib/feature-flags";
import {
  DOT_MOBILE_API_VERSION,
  type MobileAppRole,
  type MobileDotBuildSummaryDto,
  type MobilePriorityActionDto,
  type MobileUserProfileDto,
  type MobileVentureSummaryDto,
} from "./contracts";

export interface AuthenticatedMobileContext {
  userId: string;
  email: string | null;
  token: string;
  supabase: SupabaseClient<Database>;
}

interface DynamicError {
  code?: string;
  message?: string;
}

interface DynamicQueryResult {
  data: unknown;
  error: DynamicError | null;
}

interface DynamicQueryBuilder extends PromiseLike<DynamicQueryResult> {
  select(columns: string): DynamicQueryBuilder;
  eq(column: string, value: unknown): DynamicQueryBuilder;
  order(column: string, options?: { ascending?: boolean }): DynamicQueryBuilder;
  limit(count: number): DynamicQueryBuilder;
  maybeSingle(): PromiseLike<DynamicQueryResult>;
}

interface DynamicSupabaseClient {
  from(table: string): DynamicQueryBuilder;
}

const ROLE_PRIORITY: MobileAppRole[] = [
  "admin",
  "super_admin",
  "community_leader",
  "investor",
  "capital_partner",
  "founder",
  "builder",
  "vendor",
  "moderator",
];

export function mobileJson(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-DOT-Mobile-API": DOT_MOBILE_API_VERSION,
    },
  });
}

export function mobileError(error: string, message: string, status = 400): Response {
  return mobileJson(
    {
      apiVersion: DOT_MOBILE_API_VERSION,
      error,
      message,
    },
    status,
  );
}

export function isMissingTableError(error: DynamicError | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.toLowerCase().includes("could not find the table")) ||
    Boolean(error.message?.toLowerCase().includes("does not exist"))
  );
}

/**
 * Verifies a Supabase Bearer JWT from the `Authorization` header and creates
 * an RLS-scoped Supabase client bound to that caller.
 */
export async function authenticateMobileRequest(
  request: Request,
): Promise<{ ok: true; ctx: AuthenticatedMobileContext } | { ok: false; response: Response }> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return {
      ok: false,
      response: mobileError(
        "server_misconfigured",
        "Supabase auth environment is not configured.",
        503,
      ),
    };
  }

  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: mobileError("unauthorized", "Missing Bearer access token.", 401),
    };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return {
      ok: false,
      response: mobileError("unauthorized", "Empty Bearer access token.", 401),
    };
  }

  const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
    },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await supabase.auth.getClaims(token);
  const sub = data?.claims?.sub;
  if (error || !sub) {
    return {
      ok: false,
      response: mobileError("unauthorized", "Session expired or invalid token.", 401),
    };
  }

  const email = typeof data.claims.email === "string" ? data.claims.email : null;

  // Verify account is not suspended
  const { data: statusRow } = await supabase
    .from("profiles")
    .select("suspended")
    .eq("id", sub)
    .maybeSingle();

  if (statusRow?.suspended) {
    return {
      ok: false,
      response: mobileError("account_suspended", "This DOT account is currently suspended.", 403),
    };
  }

  return {
    ok: true,
    ctx: { userId: sub, email, token, supabase },
  };
}

export function resolveActiveRole(
  profileActiveRole: string | null | undefined,
  roles: MobileAppRole[],
): MobileAppRole | null {
  if (profileActiveRole && roles.includes(profileActiveRole as MobileAppRole)) {
    return profileActiveRole as MobileAppRole;
  }
  return ROLE_PRIORITY.find((role) => roles.includes(role)) ?? roles[0] ?? null;
}

export async function loadMobileIdentity(ctx: AuthenticatedMobileContext): Promise<{
  profile: MobileUserProfileDto;
  roles: MobileAppRole[];
  activeRole: MobileAppRole | null;
  onboardingCompleted: boolean;
}> {
  const [{ data: row }, { data: roleRows }] = await Promise.all([
    ctx.supabase
      .from("profiles")
      .select(
        "id, dot_id, name, username, email, phone, avatar_url, bio, location, industry, skills, achievements, verified, active_role, website, linkedin, twitter",
      )
      .eq("id", ctx.userId)
      .maybeSingle(),
    ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId),
  ]);

  const roles = ((roleRows ?? []).map((r) => r.role) as MobileAppRole[]).filter(Boolean);
  const activeRole = resolveActiveRole(row?.active_role, roles);

  const profile: MobileUserProfileDto = {
    id: ctx.userId,
    dotId: row?.dot_id ?? `DOT-${ctx.userId.slice(0, 6).toUpperCase()}`,
    name: row?.name ?? null,
    username: row?.username ?? null,
    email: row?.email ?? ctx.email,
    phone: row?.phone ?? null,
    avatarUrl: row?.avatar_url ?? null,
    bio: row?.bio ?? null,
    location: row?.location ?? null,
    industry: row?.industry ?? null,
    skills: Array.isArray(row?.skills) ? row.skills : [],
    achievements: Array.isArray(row?.achievements) ? row.achievements : [],
    verified: Boolean(row?.verified),
    activeRole,
    website: row?.website ?? null,
    linkedin: row?.linkedin ?? null,
    twitter: row?.twitter ?? null,
  };

  const onboardingCompleted = Boolean(
    roles.length > 0 && profile.name && profile.name.trim().length > 0,
  );
  return { profile, roles, activeRole, onboardingCompleted };
}

export async function loadMobileFeatureFlags(): Promise<FeatureFlags> {
  try {
    const { data, error } = await supabaseAdmin
      .from("platform_feature_flags")
      .select("key, enabled");
    if (error) return resolveFeatureFlags([], process.env);
    return resolveFeatureFlags(data ?? [], process.env);
  } catch {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
}

export async function loadUserVenturesForMobile(
  ctx: AuthenticatedMobileContext,
): Promise<MobileVentureSummaryDto[]> {
  const { data: memberships, error: memErr } = await ctx.supabase
    .from("venture_members")
    .select("venture_id, role, can_edit, can_submit, status")
    .eq("user_id", ctx.userId)
    .eq("status", "active");

  if (memErr && isMissingTableError(memErr)) return [];

  const memberMap = new Map((memberships ?? []).map((m) => [m.venture_id, m]));

  const { data: ownedRows, error: ownedErr } = await ctx.supabase
    .from("ventures")
    .select(
      "id, slug, name, tagline, sector, stage, lifecycle_status, country, city, owner_id, updated_at",
    )
    .eq("owner_id", ctx.userId)
    .order("updated_at", { ascending: false });

  if (ownedErr && isMissingTableError(ownedErr)) return [];

  const owned = ownedRows ?? [];
  const extraIds = Array.from(memberMap.keys()).filter((id) => !owned.some((v) => v.id === id));

  let teamRows: typeof owned = [];
  if (extraIds.length > 0) {
    const { data: extra } = await ctx.supabase
      .from("ventures")
      .select(
        "id, slug, name, tagline, sector, stage, lifecycle_status, country, city, owner_id, updated_at",
      )
      .in("id", extraIds)
      .order("updated_at", { ascending: false });
    teamRows = extra ?? [];
  }

  const combined = [...owned, ...teamRows].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );

  return combined.map((v) => {
    const isOwner = v.owner_id === ctx.userId;
    const mem = memberMap.get(v.id);
    return {
      id: v.id,
      slug: v.slug,
      name: v.name,
      tagline: v.tagline,
      sector: v.sector,
      stage: v.stage,
      lifecycleStatus: v.lifecycle_status,
      country: v.country,
      city: v.city,
      myRole: isOwner ? "owner" : (mem?.role ?? "viewer"),
      canEdit: isOwner || Boolean(mem?.can_edit),
      canSubmit: isOwner || Boolean(mem?.can_submit),
      updatedAt: v.updated_at,
    };
  });
}

export async function loadDotBuildSummaryForUser(
  ctx: AuthenticatedMobileContext,
): Promise<MobileDotBuildSummaryDto> {
  const dyn = ctx.supabase as unknown as DynamicSupabaseClient;
  const fallback: MobileDotBuildSummaryDto = {
    schemaReady: false,
    enrolled: false,
    applicationStatus: null,
    entryRoute: null,
    deliverablesCompleted: 0,
    deliverablesTotal: 0,
    entitlementsActive: 0,
    entitlementsTotal: 0,
    statedPackageValueUsd: 100000,
  };

  const appRes = await dyn
    .from("dot_build_applications")
    .select("id, status, entry_route")
    .eq("applicant_user_id", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (appRes.error) {
    if (isMissingTableError(appRes.error)) return fallback;
    return { ...fallback, schemaReady: true };
  }

  const app = appRes.data as { id?: string; status?: string; entry_route?: string } | null;
  if (!app?.id) {
    return { ...fallback, schemaReady: true };
  }

  const [delivRes, entRes] = await Promise.all([
    dyn.from("dot_build_cohort_deliverables").select("status").eq("builder_user_id", ctx.userId),
    dyn.from("dot_build_resource_entitlements").select("status").eq("builder_user_id", ctx.userId),
  ]);

  const deliverables = Array.isArray(delivRes.data)
    ? (delivRes.data as Array<{ status?: string }>)
    : [];
  const entitlements = Array.isArray(entRes.data)
    ? (entRes.data as Array<{ status?: string }>)
    : [];

  const completedDeliverables = deliverables.filter(
    (d) => d.status === "submitted" || d.status === "approved",
  ).length;
  const activeEntitlements = entitlements.filter(
    (e) => e.status === "allocated" || e.status === "activated" || e.status === "delivered",
  ).length;

  return {
    schemaReady: true,
    enrolled: app.status === "admitted" || app.status === "enrolled",
    applicationStatus: app.status ?? null,
    entryRoute: app.entry_route ?? null,
    deliverablesCompleted: completedDeliverables,
    deliverablesTotal: deliverables.length,
    entitlementsActive: activeEntitlements,
    entitlementsTotal: entitlements.length,
    statedPackageValueUsd: 100000,
  };
}

export async function checkPingLinked(ctx: AuthenticatedMobileContext): Promise<boolean> {
  const { data, error } = await ctx.supabase
    .from("ping_identity_links")
    .select("status")
    .eq("user_id", ctx.userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

/**
 * Pure builder priority-action generator derived strictly from actual user state.
 * Never invents fake tasks or fabricated milestones.
 */
export function buildMobilePriorityActions(input: {
  profile: MobileUserProfileDto;
  ventures: MobileVentureSummaryDto[];
  readinessScore: number | null;
  dotBuild: MobileDotBuildSummaryDto;
  communitiesCount: number;
}): MobilePriorityActionDto[] {
  const actions: MobilePriorityActionDto[] = [];

  if (input.ventures.length === 0) {
    actions.push({
      id: "create-first-venture",
      title: "Launch your first venture workspace",
      subtitle: "Define your problem, business model, and stage in DOT Build.",
      ctaLabel: "Create venture",
      targetRoute: "/venture/new",
      category: "venture",
      priority: "high",
    });
  } else {
    const draft = input.ventures.find((v) => v.lifecycleStatus === "draft");
    if (draft) {
      actions.push({
        id: `advance-draft-${draft.id}`,
        title: `Complete ${draft.name}`,
        subtitle: `${draft.sector} · ${draft.stage} draft awaiting review submission.`,
        ctaLabel: "Open Build",
        targetRoute: "/(tabs)/build",
        category: "venture",
        priority: "high",
      });
    }
  }

  if (!input.profile.skills.length || !input.profile.bio) {
    actions.push({
      id: "complete-builder-profile",
      title: "Strengthen your builder profile",
      subtitle: "Add your core skills and bio so cofounders and teams can discover you.",
      ctaLabel: "Edit profile",
      targetRoute: "/(tabs)/profile",
      category: "profile",
      priority: "normal",
    });
  }

  if (
    input.dotBuild.enrolled &&
    input.dotBuild.deliverablesTotal > input.dotBuild.deliverablesCompleted
  ) {
    actions.push({
      id: "dot-build-deliverables",
      title: "Continue DOT BUILD 2027 sprint",
      subtitle: `${input.dotBuild.deliverablesCompleted}/${input.dotBuild.deliverablesTotal} deliverables submitted.`,
      ctaLabel: "Open programme",
      targetRoute: "/programme/dot-build-2027",
      category: "programme",
      priority: "high",
    });
  } else if (!input.dotBuild.applicationStatus) {
    actions.push({
      id: "explore-dot-build-2027",
      title: "Explore DOT BUILD 2027",
      subtitle: "90-day cohort for 10,000 builders with $100,000 stated development value.",
      ctaLabel: "View programme",
      targetRoute: "/programme/dot-build-2027",
      category: "programme",
      priority: "normal",
    });
  }

  if (input.communitiesCount === 0) {
    actions.push({
      id: "discover-builders-network",
      title: "Connect with builders & hubs",
      subtitle: "Find cofounders, technical collaborators, and regional builder hubs.",
      ctaLabel: "Explore network",
      targetRoute: "/(tabs)/network",
      category: "network",
      priority: "normal",
    });
  }

  return actions.slice(0, 4);
}
