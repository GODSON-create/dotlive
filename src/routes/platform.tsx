import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { DotCapsuleButton, TactileHeroButton } from "@/components/dot/DotButtons";

export const Route = createFileRoute("/platform")({
  head: () => ({
    meta: [
      { title: "Platform — DOT | Venture Building & Capital Platform" },
      {
        name: "description",
        content:
          "Build better. Build faster. Explore how DOT unites venture development, business intelligence, FINDR discovery, collaboration, capital access, and communities.",
      },
      { property: "og:title", content: "Platform — DOT Venture Building & Capital Platform" },
      {
        property: "og:description",
        content:
          "Build better. Build faster. Six integrated capabilities helping founders and investors move forward in one environment.",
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
    tag: "GRIOT",
    desc: "AI capabilities and operational readiness diagnostics embedded inside DOT to help founders analyze markets, architect solutions, and close execution gaps early.",
  },
  {
    title: "FINDR Discovery Marketplace",
    tag: "FINDR",
    desc: "Surface reviewed venture profiles and structured asset dossiers inside DOT's integrated discovery layer, keeping public profiles distinct from formal offerings.",
  },
  {
    title: "AURION Wallet & Capital Rails",
    tag: "AURION",
    desc: "Dedicated financial and wallet infrastructure bringing investor eligibility, multi-asset rails, and capital workflows into one disciplined environment while separating non-cash DOT credits from financial assets.",
  },
  {
    title: "Ping Communication & Distribution",
    tag: "Ping",
    desc: "Integrated communication and distribution connecting founders, builders, investors, and communities through live sessions, updates, and structured reach.",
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
      eyebrow="The DOT Platform"
      title="One integrated platform to build better and build faster"
      intro="DOT brings venture development, business intelligence, FINDR discovery, collaboration, capital access, and communities together so founders and investors can move forward without friction."
    >
      <FeatureGrid items={pillars} />
      <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
        <TactileHeroButton to="/auth" search={{ mode: "signup" }} showCompanion={false}>
          Start building on DOT
        </TactileHeroButton>
        <DotCapsuleButton to="/scholarship" variant="glass" size="lg" showArrow>
          Explore DOT BUILD 2027
        </DotCapsuleButton>
      </div>
    </PageShell>
  );
}
