import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * DOT Learn / Academy has been removed as a DOT product module.
 * Educational content and media distribution live on Ping.
 * Historical course_enrollments / academy_* database records remain preserved untouched.
 */
export const Route = createFileRoute("/_authenticated/academy")({
  beforeLoad: () => {
    throw redirect({ to: "/build" });
  },
  component: () => null,
});
