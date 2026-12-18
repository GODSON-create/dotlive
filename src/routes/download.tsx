import { createFileRoute, redirect } from "@tanstack/react-router";

/** Friendly download gateway alias redirecting to Get BUILD (/start). */
export const Route = createFileRoute("/download")({
  beforeLoad: () => {
    throw redirect({ to: "/start" });
  },
  component: () => null,
});
