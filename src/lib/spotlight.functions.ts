import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const submitCampaignInput = z.object({
  ventureName: z.string().min(1).max(200),
  pitch: z.string().min(1).max(2000),
  packageType: z.enum(["Starter", "Growth", "Premium"]),
});

const updateCampaignInput = z.object({
  campaignId: z.string().uuid(),
  status: z.enum(["pending", "approved", "active", "completed", "rejected"]),
  assignedTeamMember: z.string().nullable(),
  publishedContent: z.string().nullable(),
  impressions: z.number().int().nonnegative(),
  clicks: z.number().int().nonnegative(),
  leadsGenerated: z.number().int().nonnegative(),
});

export const submitSpotlightCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: any) => {
    const payload = data && typeof data === "object" && "data" in data ? data.data : data;
    return submitCampaignInput.parse(payload);
  })
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    // Map packages to costs
    const packageCosts: Record<string, number> = {
      Starter: 20000,
      Growth: 50000,
      Premium: 200000,
    };
    const cost = packageCosts[data.packageType];

    // Map packages to target impressions
    const targetImpressions: Record<string, number> = {
      Starter: 10000,
      Growth: 30000,
      Premium: 150000,
    };

    // Atomic debit + campaign insert in one PostgreSQL transaction (migration 0009, fixes SEC-03)
    const { data: campaign, error: atomicErr } = await supabase.rpc(
      "create_spotlight_campaign_atomic",
      {
        _venture_name: data.ventureName,
        _pitch: data.pitch,
        _package_type: data.packageType,
        _cost_dot: cost,
        _target_impressions: targetImpressions[data.packageType],
      },
    );

    if (atomicErr) throw new Error(atomicErr.message);
    if (!campaign) throw new Error("Could not create Spotlight campaign");
    return campaign;
  });

export const getFounderCampaigns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId, supabase } = context;
    const { data: campaigns, error } = await supabase
      .from("spotlight_campaigns")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return campaigns;
  });

async function requireStrictAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rows, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (error) throw new Error("UNAUTHORIZED");
  const roles = (rows ?? []).map((r) => r.role);
  if (!roles.includes("admin") && !roles.includes("super_admin")) {
    throw new Error("UNAUTHORIZED");
  }
  return supabaseAdmin;
}

export const getAdminCampaigns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabaseAdmin = await requireStrictAdmin(context.userId);

    const { data: campaigns, error } = await supabaseAdmin
      .from("spotlight_campaigns")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    const userIds = Array.from(
      new Set((campaigns ?? []).map((c) => c.user_id).filter(Boolean)),
    );
    let profileMap = new Map<string, { name: string | null; email: string | null }>();
    if (userIds.length > 0) {
      const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("id, name, email")
        .in("id", userIds);
      profileMap = new Map(
        (profiles ?? []).map((p) => [p.id, { name: p.name, email: p.email }]),
      );
    }

    return (campaigns ?? []).map((c) => ({
      ...c,
      profiles: profileMap.get(c.user_id) ?? null,
    }));
  });

export const updateCampaignStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: any) => {
    const payload = data && typeof data === "object" && "data" in data ? data.data : data;
    return updateCampaignInput.parse(payload);
  })
  .handler(async ({ data, context }) => {
    const supabaseAdmin = await requireStrictAdmin(context.userId);

    const { data: before } = await supabaseAdmin
      .from("spotlight_campaigns")
      .select("status, user_id")
      .eq("id", data.campaignId)
      .maybeSingle();

    const { data: campaign, error } = await supabaseAdmin
      .from("spotlight_campaigns")
      .update({
        status: data.status,
        assigned_team_member: data.assignedTeamMember,
        published_content: data.publishedContent,
        impressions: data.impressions,
        clicks: data.clicks,
        leads_generated: data.leadsGenerated,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.campaignId)
      .select()
      .single();

    if (error) throw new Error(error.message);

    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId,
      action: "spotlight_status_update",
      target_user_id: before?.user_id ?? null,
      reason: `Campaign ${data.campaignId} -> ${data.status}`,
      before_value: JSON.stringify({ status: before?.status ?? null }),
      after_value: JSON.stringify({ status: data.status }),
    });

    return campaign;
  });
