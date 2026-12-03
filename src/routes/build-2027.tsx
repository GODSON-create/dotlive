import { createFileRoute, redirect } from "@tanstack/react-router";

/** Friendly alias redirecting to the canonical DOT BUILD 2027 programme route. */
export const Route = createFileRoute("/build-2027")({
  beforeLoad: () => {
    throw redirect({ to: "/scholarship" });
  },
  component: () => null,
});
