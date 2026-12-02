import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const safeMetaValue = z.union([z.string().max(240), z.number(), z.boolean(), z.null()]);

const trackEventInput = z.object({
  eventName: z.string().trim().min(1).max(80),
  metadata: z
    .record(z.string().min(1).max(64), safeMetaValue)
    .refine((obj) => Object.keys(obj).length <= 20, "Too many metadata keys")
    .optional(),
});

export const trackEventServer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: any) => {
    const payload = data && typeof data === "object" && "data" in data ? data.data : data;
    return trackEventInput.parse(payload);
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin
      .from("pxxl_analytics")
      .insert({
        event_name: data.eventName,
        user_id: context.userId,
        metadata: data.metadata ?? {},
      });

    if (error) {
      console.error("Failed to insert analytics event:", error);
      throw new Error("Could not record analytics event");
    }

    return { success: true };
  });
