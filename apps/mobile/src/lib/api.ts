import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DOT_MOBILE_API_VERSION,
  type MobileAppRole,
  type MobileAttachDocumentInput,
  type MobileBootstrapResponse,
  type MobileCreateVentureInput,
  type MobileDotBuildSummaryDto,
  type MobileGriotPromptInput,
  type MobileGriotReplyResponse,
  type MobileGriotStatusResponse,
  type MobileHomeResponse,
  type MobileLearnResponse,
  type MobileNetworkResponse,
  type MobileOnboardingInput,
  type MobilePriorityActionDto,
  type MobileProfileResponse,
  type MobileProfileUpdateInput,
  type MobileUpdateVentureInput,
  type MobileUserProfileDto,
  type MobileVentureDetailResponse,
  type MobileVentureSummaryDto,
} from "@dot/mobile-shared";
import { MOBILE_ENV, STORAGE_NAMESPACE } from "./env";
import { getSupabaseClient } from "./supabase";

const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24h read-only offline cache

interface CachedEnvelope<T> {
  savedAt: number;
  data: T;
}

async function readOfflineCache<T>(userId: string, key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(`${STORAGE_NAMESPACE}_cache_${userId}_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEnvelope<T>;
    if (!parsed || typeof parsed.savedAt !== "number") return null;
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

async function writeOfflineCache<T>(userId: string, key: string, data: T): Promise<void> {
  try {
    const envelope: CachedEnvelope<T> = { savedAt: Date.now(), data };
    await AsyncStorage.setItem(
      `${STORAGE_NAMESPACE}_cache_${userId}_${key}`,
      JSON.stringify(envelope),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function clearMobileCacheForUser(userId: string): Promise<void> {
  const prefix = `${STORAGE_NAMESPACE}_cache_${userId}_`;
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const matching = allKeys.filter((k) => k.startsWith(prefix));
    if (matching.length > 0) {
      await AsyncStorage.multiRemove(matching);
      return;
    }
  } catch {
    // Fallback to static key list below
  }
  const keys = ["bootstrap", "home", "ventures", "network", "learn", "profile", "griot"];
  await Promise.all(
    keys.map((k) => AsyncStorage.removeItem(`${prefix}${k}`).catch(() => undefined)),
  );
}

async function getActiveSessionOrThrow(): Promise<{ token: string; userId: string; email: string | null }> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token || !data.session.user) {
    throw new Error("Sign in to continue.");
  }
  return {
    token: data.session.access_token,
    userId: data.session.user.id,
    email: data.session.user.email ?? null,
  };
}

class EndpointUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EndpointUnavailableError";
  }
}

async function callMobileApi<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PATCH"; body?: unknown } = {},
): Promise<T> {
  const { token } = await getActiveSessionOrThrow();
  const response = await fetch(`${MOBILE_ENV.apiBaseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentType = response.headers.get("content-type") ?? "";
  if (response.status === 404 || !contentType.includes("application/json")) {
    throw new EndpointUnavailableError(
      `Mobile API endpoint ${path} is not yet deployed on ${MOBILE_ENV.apiBaseUrl}`,
    );
  }

  const payload = (await response.json()) as T & { message?: string; error?: string };
  if (!response.ok) {
    throw new Error(payload.message || payload.error || `Request failed (${response.status})`);
  }
  return payload;
}

// ─────────────────────────────────────────────────────────────────────────────
// Direct RLS-Scoped Supabase Fallback (active while target host predates /api/v1/mobile/*)
// Reuses the EXACT canonical DOT tables with RLS enforced by the user's JWT.
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_DOT_BUILD: MobileDotBuildSummaryDto = {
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

async function fallbackLoadIdentity(userId: string, email: string | null): Promise<{
  profile: MobileUserProfileDto;
  roles: MobileAppRole[];
  activeRole: MobileAppRole | null;
  onboardingCompleted: boolean;
}> {
  const supabase = getSupabaseClient();
  const [{ data: row }, { data: roleRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, dot_id, name, username, email, phone, avatar_url, bio, location, industry, skills, achievements, verified, active_role, website, linkedin, twitter",
      )
      .eq("id", userId)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);

  const roles = ((roleRows ?? []).map((r: { role: string }) => r.role) as MobileAppRole[]).filter(
    Boolean,
  );
  const activeRole =
    row?.active_role && roles.includes(row.active_role as MobileAppRole)
      ? (row.active_role as MobileAppRole)
      : roles[0] ?? null;

  const profile: MobileUserProfileDto = {
    id: userId,
    dotId: row?.dot_id ?? `DOT-${userId.slice(0, 6).toUpperCase()}`,
    name: row?.name ?? null,
    username: row?.username ?? null,
    email: row?.email ?? email,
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

  return {
    profile,
    roles,
    activeRole,
    onboardingCompleted: Boolean(roles.length > 0 && profile.name && profile.name.trim().length > 0),
  };
}

async function fallbackLoadVentures(userId: string): Promise<MobileVentureSummaryDto[]> {
  const supabase = getSupabaseClient();
  const { data: ownedRows } = await supabase
    .from("ventures")
    .select("id, slug, name, tagline, sector, stage, lifecycle_status, country, city, owner_id, updated_at")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });

  return (ownedRows ?? []).map((v: Record<string, unknown>) => ({
    id: String(v.id),
    slug: String(v.slug ?? ""),
    name: String(v.name ?? "Untitled Venture"),
    tagline: (v.tagline as string | null) ?? null,
    sector: String(v.sector ?? "Technology"),
    stage: String(v.stage ?? "Idea"),
    lifecycleStatus: String(v.lifecycle_status ?? "draft"),
    country: (v.country as string | null) ?? null,
    city: (v.city as string | null) ?? null,
    myRole: "owner",
    canEdit: true,
    canSubmit: true,
    updatedAt: String(v.updated_at ?? new Date().toISOString()),
  }));
}

function buildFallbackActions(
  profile: MobileUserProfileDto,
  ventures: MobileVentureSummaryDto[],
): MobilePriorityActionDto[] {
  const list: MobilePriorityActionDto[] = [];
  if (ventures.length === 0) {
    list.push({
      id: "create-first-venture",
      title: "Launch your first venture workspace",
      subtitle: "Define your problem, business model, and stage in DOT Build.",
      ctaLabel: "Create venture",
      targetRoute: "/venture/new",
      category: "venture",
      priority: "high",
    });
  }
  if (!profile.skills.length || !profile.bio) {
    list.push({
      id: "complete-builder-profile",
      title: "Strengthen your builder profile",
      subtitle: "Add your core skills and bio so cofounders and teams can discover you.",
      ctaLabel: "Edit profile",
      targetRoute: "/(tabs)/profile",
      category: "profile",
      priority: "normal",
    });
  }
  list.push({
    id: "explore-dot-build-2027",
    title: "Explore DOT BUILD 2027",
    subtitle: "90-day cohort for 10,000 builders with $100,000 stated development value.",
    ctaLabel: "View programme",
    targetRoute: "/programme/dot-build-2027",
    category: "programme",
    priority: "normal",
  });
  return list.slice(0, 4);
}

// ─────────────────────────────────────────────────────────────────────────────
// Public Typed API Methods
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchMobileBootstrap(): Promise<MobileBootstrapResponse> {
  const { userId, email } = await getActiveSessionOrThrow();
  try {
    const data = await callMobileApi<MobileBootstrapResponse>("/api/v1/mobile/bootstrap");
    await writeOfflineCache(userId, "bootstrap", data);
    return data;
  } catch (err) {
    if (err instanceof EndpointUnavailableError) {
      const [identity, ventures] = await Promise.all([
        fallbackLoadIdentity(userId, email),
        fallbackLoadVentures(userId),
      ]);
      const data: MobileBootstrapResponse = {
        apiVersion: DOT_MOBILE_API_VERSION,
        profile: identity.profile,
        roles: identity.roles,
        activeRole: identity.activeRole,
        onboardingCompleted: identity.onboardingCompleted,
        featureFlags: { venture_registry_enabled: true, griot_enabled: false },
        pingLinked: false,
        griotConfigured: false,
        stats: {
          venturesCount: ventures.length,
          publishedVenturesCount: ventures.filter((v) => v.lifecycleStatus === "published").length,
          readinessScore: null,
          communitiesCount: 0,
        },
      };
      await writeOfflineCache(userId, "bootstrap", data);
      return data;
    }
    const cached = await readOfflineCache<MobileBootstrapResponse>(userId, "bootstrap");
    if (cached) return cached;
    throw err;
  }
}

export async function fetchMobileHome(): Promise<{ data: MobileHomeResponse; fromCache: boolean }> {
  const { userId, email } = await getActiveSessionOrThrow();
  try {
    const data = await callMobileApi<MobileHomeResponse>("/api/v1/mobile/home");
    await writeOfflineCache(userId, "home", data);
    return { data, fromCache: false };
  } catch (err) {
    if (err instanceof EndpointUnavailableError) {
      const [identity, ventures] = await Promise.all([
        fallbackLoadIdentity(userId, email),
        fallbackLoadVentures(userId),
      ]);
      const data: MobileHomeResponse = {
        apiVersion: DOT_MOBILE_API_VERSION,
        profile: identity.profile,
        activeRole: identity.activeRole,
        roles: identity.roles,
        readiness: {
          score: null,
          stage: ventures[0]?.stage ?? "Idea",
          assessmentsCount: 0,
          trend: [],
        },
        ventures,
        nextActions: buildFallbackActions(identity.profile, ventures),
        opportunities: [
          {
            id: "dot-build-2027",
            kind: "programme",
            title: "DOT BUILD 2027",
            subtitle:
              "10,000 builders · 90 days · $100,000 stated builder development package value",
            badge: "Cohort 2027",
            dateLabel: "90-Day Cohort",
            targetRoute: "/programme/dot-build-2027",
          },
        ],
        communities: [],
        dotBuild: EMPTY_DOT_BUILD,
        griot: {
          enabled: false,
          configured: false,
          statusLabel: "Awaiting backend activation",
          suggestedPrompts: [
            "Help me identify a high-conviction industry bottleneck to automate",
            "Turn my startup idea into a structured problem, customer, and revenue model",
            "Create a practical 90-day MVP roadmap for a lean founding team",
          ],
        },
        pingLinked: false,
      };
      await writeOfflineCache(userId, "home", data);
      return { data, fromCache: false };
    }
    const cached = await readOfflineCache<MobileHomeResponse>(userId, "home");
    if (cached) return { data: cached, fromCache: true };
    throw err;
  }
}

export async function submitMobileOnboarding(input: MobileOnboardingInput): Promise<void> {
  const { userId } = await getActiveSessionOrThrow();
  try {
    await callMobileApi("/api/v1/mobile/onboarding", { method: "POST", body: input });
  } catch (err) {
    if (!(err instanceof EndpointUnavailableError)) throw err;
    const supabase = getSupabaseClient();
    const { error: profErr } = await supabase
      .from("profiles")
      .update({
        name: input.name,
        username: input.username?.trim() ? input.username.trim().toLowerCase() : null,
        location: input.location || null,
        industry: input.industry || null,
        bio: input.bio || null,
        skills: input.skills,
        active_role: input.roles[0] ?? "founder",
      })
      .eq("id", userId);
    if (profErr) throw new Error(profErr.message);

    const selfAssignable = input.roles.filter((r) =>
      ["founder", "builder", "vendor", "community_leader"].includes(r),
    );
    if (selfAssignable.length > 0) {
      const { data: existingRoles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      const existingSet = new Set(
        (existingRoles ?? []).map((row: { role: string }) => row.role),
      );
      const toInsert = selfAssignable
        .filter((r) => !existingSet.has(r))
        .map((role) => ({ user_id: userId, role }));
      if (toInsert.length > 0) {
        await supabase.from("user_roles").insert(toInsert);
      }
    }

    await supabase.from("builder_profiles").upsert(
      {
        id: userId,
        headline: `${input.roles[0] === "builder" ? "Builder" : "Founder"} · ${input.industry || "Multi-sector"}`,
        bio: input.bio || null,
        skills: input.skills,
        available: input.objective === "join_venture",
      },
      { onConflict: "id" },
    );
  }
}

export async function fetchMobileVentures(): Promise<{
  ventures: MobileVentureSummaryDto[];
  fromCache: boolean;
}> {
  const { userId } = await getActiveSessionOrThrow();
  try {
    const res = await callMobileApi<{ ventures: MobileVentureSummaryDto[] }>(
      "/api/v1/mobile/ventures",
    );
    await writeOfflineCache(userId, "ventures", res.ventures);
    return { ventures: res.ventures, fromCache: false };
  } catch (err) {
    if (err instanceof EndpointUnavailableError) {
      const ventures = await fallbackLoadVentures(userId);
      await writeOfflineCache(userId, "ventures", ventures);
      return { ventures, fromCache: false };
    }
    const cached = await readOfflineCache<MobileVentureSummaryDto[]>(userId, "ventures");
    if (cached) return { ventures: cached, fromCache: true };
    throw err;
  }
}

export async function createMobileVenture(
  input: MobileCreateVentureInput,
): Promise<{ ventureId: string }> {
  try {
    return await callMobileApi<{ ventureId: string }>("/api/v1/mobile/ventures", {
      method: "POST",
      body: input,
    });
  } catch (err) {
    if (!(err instanceof EndpointUnavailableError)) throw err;
    const supabase = getSupabaseClient();
    const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await supabase.rpc("create_venture_draft", {
      _name: input.name,
      _slug: slug,
      _sector: input.sector,
      _stage: input.stage,
      _country: input.country ?? undefined,
      _city: input.city ?? undefined,
      _tagline: input.tagline ?? undefined,
      _description: input.description ?? undefined,
      _business_model: input.businessModel ?? undefined,
      _website_url: input.websiteUrl ?? undefined,
      _logo_url: undefined,
    });
    if (error) throw new Error(error.message);
    return { ventureId: String(data) };
  }
}

export async function fetchMobileVentureDetail(ventureId: string): Promise<{
  data: MobileVentureDetailResponse;
  fromCache: boolean;
}> {
  const { userId } = await getActiveSessionOrThrow();
  try {
    const data = await callMobileApi<MobileVentureDetailResponse>(
      `/api/v1/mobile/ventures/${encodeURIComponent(ventureId)}`,
    );
    await writeOfflineCache(userId, `venture_${ventureId}`, data);
    return { data, fromCache: false };
  } catch (err) {
    if (err instanceof EndpointUnavailableError) {
      const supabase = getSupabaseClient();
      const [ventureRes, membersRes, docsRes, metricsRes] = await Promise.all([
        supabase.from("ventures").select("*").eq("id", ventureId).maybeSingle(),
        supabase
          .from("venture_members")
          .select("id, user_id, role, title, status, can_edit, can_submit, can_manage_team")
          .eq("venture_id", ventureId)
          .eq("status", "active"),
        supabase
          .from("venture_documents")
          .select("id, title, doc_type, visibility, storage_path, external_url, mime_type, created_at")
          .eq("venture_id", ventureId)
          .order("created_at", { ascending: false }),
        supabase
          .from("venture_metrics")
          .select(
            "id, period_label, customers_count, monthly_revenue_usd, operating_metric_label, operating_metric_value, traction_summary",
          )
          .eq("venture_id", ventureId)
          .order("created_at", { ascending: false })
          .limit(8),
      ]);
      const v = ventureRes.data as Record<string, unknown> | null;
      if (!v) throw new Error("Venture not found or access denied.");
      const isOwner = v.owner_id === userId;
      const lifecycleStatus = String(v.lifecycle_status ?? "draft");
      const data: MobileVentureDetailResponse = {
        apiVersion: DOT_MOBILE_API_VERSION,
        venture: {
          id: String(v.id),
          slug: String(v.slug ?? ""),
          name: String(v.name ?? "Untitled Venture"),
          tagline: (v.tagline as string | null) ?? null,
          sector: String(v.sector ?? "Technology"),
          stage: String(v.stage ?? "Idea"),
          lifecycleStatus,
          country: (v.country as string | null) ?? null,
          city: (v.city as string | null) ?? null,
          description: (v.description as string | null) ?? null,
          businessModel: (v.business_model as string | null) ?? null,
          websiteUrl: (v.website_url as string | null) ?? null,
          reviewFeedback: (v.review_feedback as string | null) ?? null,
          submittedAt: (v.submitted_at as string | null) ?? null,
          publishedAt: (v.published_at as string | null) ?? null,
          myRole: isOwner ? "owner" : "member",
          canEdit: isOwner,
          canSubmit: isOwner,
          canManageTeam: isOwner,
          isEditableStatus: ["draft", "changes_requested", "approved", "published"].includes(
            lifecycleStatus,
          ),
          updatedAt: String(v.updated_at ?? new Date().toISOString()),
        },
        members: ((membersRes.data ?? []) as Array<Record<string, unknown>>).map((m) => ({
          id: String(m.id),
          userId: String(m.user_id),
          name: "Venture Member",
          dotId: null,
          role: String(m.role ?? "member"),
          title: (m.title as string | null) ?? null,
          status: String(m.status ?? "active"),
        })),
        documents: ((docsRes.data ?? []) as Array<Record<string, unknown>>).map((d) => ({
          id: String(d.id),
          title: String(d.title ?? "Document"),
          docType: String(d.doc_type ?? "other"),
          visibility: String(d.visibility ?? "investor"),
          storagePath: (d.storage_path as string | null) ?? null,
          externalUrl: (d.external_url as string | null) ?? null,
          mimeType: (d.mime_type as string | null) ?? null,
          createdAt: String(d.created_at ?? ""),
        })),
        metrics: ((metricsRes.data ?? []) as Array<Record<string, unknown>>).map((m) => ({
          id: String(m.id),
          periodLabel: String(m.period_label ?? ""),
          customersCount: typeof m.customers_count === "number" ? m.customers_count : null,
          monthlyRevenueUsd: typeof m.monthly_revenue_usd === "number" ? m.monthly_revenue_usd : null,
          operatingMetricLabel: (m.operating_metric_label as string | null) ?? null,
          operatingMetricValue: (m.operating_metric_value as string | null) ?? null,
          tractionSummary: (m.traction_summary as string | null) ?? null,
        })),
      };
      await writeOfflineCache(userId, `venture_${ventureId}`, data);
      return { data, fromCache: false };
    }
    const cached = await readOfflineCache<MobileVentureDetailResponse>(userId, `venture_${ventureId}`);
    if (cached) return { data: cached, fromCache: true };
    throw err;
  }
}

export async function updateMobileVenture(
  ventureId: string,
  input: MobileUpdateVentureInput,
): Promise<void> {
  try {
    await callMobileApi(`/api/v1/mobile/ventures/${encodeURIComponent(ventureId)}`, {
      method: "PATCH",
      body: input,
    });
  } catch (err) {
    if (!(err instanceof EndpointUnavailableError)) throw err;
    const supabase = getSupabaseClient();
    if (input.action === "submit_for_review") {
      const { error } = await supabase.rpc("transition_venture_lifecycle", {
        _venture_id: ventureId,
        _to_status: "submitted",
        _feedback: "Submitted for DOT review from DOT Native Mobile",
      });
      if (error) throw new Error(error.message);
      return;
    }
    const { error } = await supabase
      .from("ventures")
      .update({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.sector !== undefined ? { sector: input.sector } : {}),
        ...(input.stage !== undefined ? { stage: input.stage } : {}),
        ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.businessModel !== undefined ? { business_model: input.businessModel } : {}),
        ...(input.country !== undefined ? { country: input.country } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.websiteUrl !== undefined ? { website_url: input.websiteUrl } : {}),
      })
      .eq("id", ventureId);
    if (error) throw new Error(error.message);
  }
}

export async function attachMobileVentureDocument(
  ventureId: string,
  input: MobileAttachDocumentInput,
): Promise<void> {
  const { userId } = await getActiveSessionOrThrow();
  try {
    await callMobileApi(`/api/v1/mobile/ventures/${encodeURIComponent(ventureId)}`, {
      method: "POST",
      body: input,
    });
  } catch (err) {
    if (!(err instanceof EndpointUnavailableError)) throw err;
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("venture_documents").insert({
      venture_id: ventureId,
      uploaded_by: userId,
      title: input.title,
      doc_type: input.docType,
      visibility: input.visibility,
      storage_path: input.storagePath ?? null,
      external_url: input.externalUrl ?? null,
      mime_type: input.mimeType ?? null,
      size_bytes: input.sizeBytes ?? null,
    });
    if (error) throw new Error(error.message);
  }
}

export async function fetchMobileNetwork(params?: {
  q?: string;
  industry?: string;
}): Promise<{ data: MobileNetworkResponse; fromCache: boolean }> {
  const { userId } = await getActiveSessionOrThrow();
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  if (params?.industry?.trim()) qs.set("industry", params.industry.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  try {
    const data = await callMobileApi<MobileNetworkResponse>(`/api/v1/mobile/network${suffix}`);
    if (!suffix) await writeOfflineCache(userId, "network", data);
    return { data, fromCache: false };
  } catch (err) {
    if (err instanceof EndpointUnavailableError) {
      const supabase = getSupabaseClient();
      const [profilesRes, venturesRes, communitiesRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, dot_id, name, username, industry, location, skills, verified")
          .eq("suspended", false)
          .neq("id", userId)
          .limit(25),
        supabase
          .from("ventures")
          .select("id, slug, name, tagline, sector, stage, country")
          .eq("lifecycle_status", "published")
          .limit(20),
        supabase
          .from("communities")
          .select("id, name, description, category, country, city, referral_code")
          .eq("visibility", "public")
          .limit(20),
      ]);
      const data: MobileNetworkResponse = {
        apiVersion: DOT_MOBILE_API_VERSION,
        builders: (profilesRes.data ?? [])
          .filter((p: Record<string, unknown>) => Boolean(p.name))
          .map((p: Record<string, unknown>) => ({
            id: String(p.id),
            dotId: String(p.dot_id ?? ""),
            name: String(p.name),
            username: (p.username as string | null) ?? null,
            headline: null,
            industry: (p.industry as string | null) ?? null,
            location: (p.location as string | null) ?? null,
            skills: Array.isArray(p.skills) ? (p.skills as string[]) : [],
            verified: Boolean(p.verified),
            availableForTeam: false,
          })),
        ventures: (venturesRes.data ?? []).map((v: Record<string, unknown>) => ({
          id: String(v.id),
          slug: String(v.slug ?? ""),
          name: String(v.name ?? ""),
          tagline: (v.tagline as string | null) ?? null,
          sector: String(v.sector ?? ""),
          stage: String(v.stage ?? ""),
          country: (v.country as string | null) ?? null,
        })),
        communities: (communitiesRes.data ?? []).map((c: Record<string, unknown>) => ({
          id: String(c.id),
          name: String(c.name ?? ""),
          description: (c.description as string | null) ?? null,
          category: (c.category as string | null) ?? null,
          country: (c.country as string | null) ?? null,
          city: (c.city as string | null) ?? null,
          referralCode: String(c.referral_code ?? ""),
        })),
        ping: { linked: false, configured: false, deepLinkUrl: null },
      };
      return { data, fromCache: false };
    }
    const cached = await readOfflineCache<MobileNetworkResponse>(userId, "network");
    if (cached) return { data: cached, fromCache: true };
    throw err;
  }
}

export async function fetchMobileLearn(): Promise<{
  data: MobileLearnResponse;
  fromCache: boolean;
}> {
  const { userId } = await getActiveSessionOrThrow();
  try {
    const data = await callMobileApi<MobileLearnResponse>("/api/v1/mobile/learn");
    await writeOfflineCache(userId, "learn", data);
    return { data, fromCache: false };
  } catch (err) {
    if (err instanceof EndpointUnavailableError) {
      const data: MobileLearnResponse = {
        apiVersion: DOT_MOBILE_API_VERSION,
        recommendedStage: "Idea",
        programs: [],
        courses: [],
        certificatesCount: 0,
        dotBuildEducationTrack: {
          title: "DOT BUILD 2027 Education Curriculum",
          statedValueUsd: 10000,
          summary:
            "Structured 90-day venture creation, industry problem identification, AI automation, product development, and commercialisation curriculum.",
          modules: [
            "Industry Problem Identification & Customer Discovery",
            "Business Model Design & Unit Economics",
            "AI Integration & Workflow Automation",
            "Product Architecture & Rapid MVP Shipping",
            "Commercialisation, Distribution & Capital Readiness",
          ],
          programmeRoute: "/programme/dot-build-2027",
        },
      };
      return { data, fromCache: false };
    }
    const cached = await readOfflineCache<MobileLearnResponse>(userId, "learn");
    if (cached) return { data: cached, fromCache: true };
    throw err;
  }
}

export async function fetchMobileProfile(): Promise<{
  data: MobileProfileResponse;
  fromCache: boolean;
}> {
  const { userId, email } = await getActiveSessionOrThrow();
  try {
    const data = await callMobileApi<MobileProfileResponse>("/api/v1/mobile/profile");
    await writeOfflineCache(userId, "profile", data);
    return { data, fromCache: false };
  } catch (err) {
    if (err instanceof EndpointUnavailableError) {
      const [identity, ventures] = await Promise.all([
        fallbackLoadIdentity(userId, email),
        fallbackLoadVentures(userId),
      ]);
      const data: MobileProfileResponse = {
        apiVersion: DOT_MOBILE_API_VERSION,
        profile: identity.profile,
        roles: identity.roles,
        ventures,
        communitiesCount: 0,
        certificatesCount: 0,
        readinessScore: null,
        pingLinked: false,
        dotBuild: EMPTY_DOT_BUILD,
      };
      return { data, fromCache: false };
    }
    const cached = await readOfflineCache<MobileProfileResponse>(userId, "profile");
    if (cached) return { data: cached, fromCache: true };
    throw err;
  }
}

export async function updateMobileProfile(input: MobileProfileUpdateInput): Promise<void> {
  const { userId } = await getActiveSessionOrThrow();
  try {
    await callMobileApi("/api/v1/mobile/profile", { method: "PATCH", body: input });
  } catch (err) {
    if (!(err instanceof EndpointUnavailableError)) throw err;
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
        ...(input.industry !== undefined ? { industry: input.industry } : {}),
        ...(input.skills !== undefined ? { skills: input.skills } : {}),
        ...(input.website !== undefined ? { website: input.website } : {}),
        ...(input.linkedin !== undefined ? { linkedin: input.linkedin } : {}),
        ...(input.activeRole !== undefined ? { active_role: input.activeRole } : {}),
      })
      .eq("id", userId);
    if (error) throw new Error(error.message);
  }
}

export async function fetchMobileGriotStatus(): Promise<MobileGriotStatusResponse> {
  try {
    return await callMobileApi<MobileGriotStatusResponse>("/api/v1/mobile/griot");
  } catch {
    return {
      apiVersion: DOT_MOBILE_API_VERSION,
      enabled: false,
      configured: false,
      state: "disabled",
      message:
        "GRIOT AI activates once the DOT mobile API endpoint and GRIOT service credentials are connected on the backend.",
      capabilities: [
        "Venture model & market stress-testing",
        "Customer discovery & validation sprint plans",
        "AI automation workflow design",
        "Learning guidance tailored to venture stage",
      ],
      suggestedPrompts: [
        "Help me identify an industry workflow worth automating with AI",
        "Stress-test my venture's revenue model and pricing",
        "Draft a 14-day customer discovery plan",
      ],
    };
  }
}

export async function sendMobileGriotPrompt(
  input: MobileGriotPromptInput,
): Promise<MobileGriotReplyResponse> {
  return callMobileApi<MobileGriotReplyResponse>("/api/v1/mobile/griot", {
    method: "POST",
    body: input,
  });
}
