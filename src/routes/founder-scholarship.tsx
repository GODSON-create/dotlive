import { createFileRoute, redirect } from "@tanstack/react-router";

/** Canonical route is /scholarship — redirect legacy duplicate cleanly. */
export const Route = createFileRoute("/founder-scholarship")({
  beforeLoad: () => {
    throw redirect({ to: "/scholarship" });
  },
  component: () => null,
});
