import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export function useWallet() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["wallet", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallets")
        .select("balance")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data?.balance ?? 0;
    },
  });
}

export function useMyProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my_profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, email, dot_id, avatar_url")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useTransactions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["transactions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useFounderProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["founder_profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("founder_profiles")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useAssessments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["assessments", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyEnrollments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["enrollments", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("course_enrollments")
        .select("*")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyMemberships() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["memberships", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_members")
        .select(
          "*, communities(id,name,description,region,category,community_type,city,country,university_name)",
        )
        .eq("founder_id", user!.id)
        .order("joined_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * Multi-community safe replacement for previous `.maybeSingle()` call that threw PGRST116
 * whenever a user belonged to 2+ communities.
 */
export function useMyMembership() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["membership", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_members")
        .select(
          "*, communities(id,name,description,region,category,community_type,city,country,university_name)",
        )
        .eq("founder_id", user!.id)
        .order("joined_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });
}

export function useMyAcademyProgress() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-academy-progress", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [enrollmentsRes, progressRes, certificatesRes] = await Promise.all([
        supabase
          .from("academy_enrollments")
          .select(
            "id, program_id, status, started_at, completed_at, academy_programs(id, name, code)",
          )
          .eq("user_id", user!.id),
        supabase
          .from("academy_module_progress")
          .select("id, module_id, program_id, status, best_score, completed_at")
          .eq("user_id", user!.id),
        supabase
          .from("academy_certificates")
          .select("id, program_id, certificate_id, average_score, issued_at")
          .eq("user_id", user!.id),
      ]);
      return {
        enrollments: enrollmentsRes.data ?? [],
        completedModules: (progressRes.data ?? []).filter((m) => m.status === "completed").length,
        totalStartedModules: (progressRes.data ?? []).length,
        certificates: certificatesRes.data ?? [],
      };
    },
  });
}

export function useMyTransferRequests() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["transfer-requests", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transfer_requests")
        .select("*")
        .or(`sender_id.eq.${user!.id},recipient_id.eq.${user!.id}`)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyPayments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-payments", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select(
          "id, reference, dot_amount, naira_amount, usd_amount, status, channel, credited_at, paid_at, created_at",
        )
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyInvestorSaves() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["investor-saves", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("investor_saves")
        .select("*")
        .eq("investor_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyMeetingRequests() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["meeting-requests", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meeting_requests")
        .select("*")
        .or(`investor_id.eq.${user!.id},founder_id.eq.${user!.id}`)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });
}

// ============ DOT Work ============

export function useServices(category?: string, search?: string) {
  return useQuery({
    queryKey: ["services", category ?? "all", search ?? ""],
    queryFn: async () => {
      let q = supabase
        .from("services")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (category) q = q.eq("category", category);
      if (search && search.trim()) q = q.ilike("title", `%${search.trim()}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyBuilderProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["builder_profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("builder_profiles")
        .select("*")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useMyServices() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my_services", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("builder_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyOrders(role: "client" | "builder") {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["orders", role, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const col = role === "client" ? "client_id" : "builder_id";
      const { data, error } = await supabase
        .from("service_orders")
        .select("*")
        .eq(col, user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useBuilderStats(builderId?: string) {
  return useQuery({
    queryKey: ["builder_stats", builderId],
    enabled: !!builderId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_builder_stats", { _builder_id: builderId! });
      if (error) throw error;
      return data?.[0] ?? { orders_completed: 0, total_earned: 0, avg_rating: 0, review_count: 0 };
    },
  });
}
