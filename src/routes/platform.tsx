import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { DotCapsuleButton, TactileHeroButton } from "@/components/dot/DotButtons";

export const Route = createFileRoute("/platform")({
  head: () => ({
    meta: [
      { title: "Explore BUILD — BUILD by DOT | Venture-Building & Execution Application" },
      {
        name: "description",
        content:
          "Explore how BUILD by DOT unites venture workspaces, GRIOT AI intelligence, FINDR discovery, PING by DOT connectivity, AURION capital rails, and communities.",
      },
      { property: "og:title", content: "Explore BUILD — BUILD by DOT" },
      {
        property: "og:description",
        content:
          "Build better. Build faster. Explore the venture-building and execution application within the DOT ecosystem.",
      },
    ],
  }),
  component: PlatformPage,
});

const pillars = [
  {
    title: "Venture Development",
    tag: "Core Workspace",
    desc: "Build structured venture profiles, collaborate with co-founders and builders, attach supporting evidence, and track every milestone from early draft to public launch.",
  },
  {
    title: "GRIOT AI & Venture Intelligence",
    tag: "GRIOT AI",
    desc: "AI capabilities and operational readiness diagnostics embedded inside BUILD to help founders analyze markets, architect solutions, and close execution gaps early.",
  },
  {
    title: "FINDR Discovery Marketplace",
    tag: "FINDR",
    desc: "Surface reviewed venture profiles and structured asset dossiers inside BUILD's integrated discovery layer, keeping public profiles distinct from formal offerings.",
  },
  {
    title: "AURION Wallet & Capital Rails",
    tag: "AURION",
    desc: "Dedicated financial infrastructure powering BUILD Wallet rails, investor eligibility, and capital workflows while keeping non-cash DOT ecosystem credits distinct from financial assets.",
  },
  {
    title: "PING by DOT Connectivity",
    tag: "PING by DOT",
    desc: "Connect BUILD with PING by DOT — the ecosystem's dedicated communication and distribution application — for structured alerts, reach, and founder-investor connections.",
  },
  {
    title: "Communities & Institutions",
    tag: "Ecosystem",
    desc: "Accelerate momentum through execution Foundries, university hubs, industry circles, competitive pitchathons, and tools built for community leaders.",
  },
];

function PlatformPage() {
  return (
    <PageShell
      eyebrow="Explore BUILD by DOT"
      title="The venture-building and execution application in the DOT ecosystem"
      intro="BUILD brings venture development, GRIOT AI intelligence, FINDR discovery, AURION wallet rails, PING by DOT connectivity, and communities into one focused application."
    >
      <FeatureGrid items={pillars} />
      <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
        <TactileHeroButton to="/start" showCompanion={false}>
          Get BUILD
        </TactileHeroButton>
        <DotCapsuleButton to="/auth" variant="glass" size="lg" showArrow diagonal>
          Sign In
        </DotCapsuleButton>
        <DotCapsuleButton to="/scholarship" variant="glass" size="lg" showArrow>
          DOT BUILD 2027 Cohort
        </DotCapsuleButton>
      </div>
    </PageShell>
  );
}
