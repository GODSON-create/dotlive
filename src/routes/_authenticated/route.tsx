import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeInternalDestination, storePendingDeepLink } from "@/lib/ping/deep-links";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      const intended = sanitizeInternalDestination(
        `${location.pathname}${location.searchStr ?? ""}`,
      );
      if (intended) storePendingDeepLink(intended);
      throw redirect({
        to: "/auth",
        search: intended ? ({ next: intended } as never) : undefined,
      });
    }
    return { user: data.user };
  },
  component: () => <Outlet />,
});
