import { createFileRoute } from "@tanstack/react-router";
import { DOT_MOBILE_API_VERSION, type MobileLearnResponse } from "@/lib/mobile/contracts";

/**
 * GET /api/v1/mobile/learn
 * Practical builder learning paths, academy progress, certificates, and
 * DOT BUILD 2027 Education curriculum overview.
 */
export const Route = createFileRoute("/api/v1/mobile/learn")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const api = await import("@/lib/mobile/api-auth.server");
        const auth = await api.authenticateMobileRequest(request);
        if (!auth.ok) return auth.response;

        const { ctx } = auth;

        const [
          ventures,
          programsRes,
          modulesRes,
          enrollmentsRes,
          progressRes,
          certificatesRes,
          coursesRes,
          courseEnrollmentsRes,
        ] = await Promise.all([
          api.loadUserVenturesForMobile(ctx),
          ctx.supabase
            .from("academy_programs")
            .select("id, code, name, description, estimated_minutes, status, sort_order")
            .eq("status", "published")
            .order("sort_order", { ascending: true })
            .limit(20),
          ctx.supabase
            .from("academy_modules")
            .select("id, program_id, is_active")
            .eq("is_active", true),
          ctx.supabase.from("academy_enrollments").select("program_id").eq("user_id", ctx.userId),
          ctx.supabase
            .from("academy_module_progress")
            .select("program_id, status")
            .eq("user_id", ctx.userId),
          ctx.supabase
            .from("academy_certificates")
            .select("id", { count: "exact", head: true })
            .eq("user_id", ctx.userId),
          ctx.supabase
            .from("courses")
            .select("id, title, description, category")
            .eq("is_published", true)
            .order("created_at", { ascending: false })
            .limit(20),
          ctx.supabase.from("course_enrollments").select("course_id").eq("user_id", ctx.userId),
        ]);

        const enrolledProgramIds = new Set((enrollmentsRes.data ?? []).map((e) => e.program_id));
        const enrolledCourseIds = new Set(
          (courseEnrollmentsRes.data ?? []).map((e) => e.course_id),
        );

        const moduleCountByProgram = new Map<string, number>();
        for (const mod of modulesRes.data ?? []) {
          moduleCountByProgram.set(
            mod.program_id,
            (moduleCountByProgram.get(mod.program_id) ?? 0) + 1,
          );
        }

        const completedByProgram = new Map<string, number>();
        for (const prog of progressRes.data ?? []) {
          if (prog.status === "completed") {
            completedByProgram.set(
              prog.program_id,
              (completedByProgram.get(prog.program_id) ?? 0) + 1,
            );
          }
        }

        const programs = (programsRes.data ?? []).map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          description: p.description,
          estimatedMinutes: p.estimated_minutes,
          modulesCount: moduleCountByProgram.get(p.id) ?? 0,
          completedModulesCount: completedByProgram.get(p.id) ?? 0,
          enrolled: enrolledProgramIds.has(p.id),
        }));

        const courses = (coursesRes.data ?? []).map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          category: c.category,
          enrolled: enrolledCourseIds.has(c.id),
        }));

        const payload: MobileLearnResponse = {
          apiVersion: DOT_MOBILE_API_VERSION,
          recommendedStage: ventures[0]?.stage ?? "Idea",
          programs,
          courses,
          certificatesCount: certificatesRes.count ?? 0,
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

        return api.mobileJson(payload);
      },
    },
  },
});
