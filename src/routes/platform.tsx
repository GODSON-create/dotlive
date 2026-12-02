import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { TactileHeroButton } from "@/components/dot/DotButtons";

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
    title: "Business Intelligence",
    tag: "Readiness",
    desc: "Measure operational maturity across market, product, strategy, and execution so founders spot gaps early and investors evaluate real progress with clarity.",
  },
  {
    title: "FINDR Discovery Marketplace",
    tag: "FINDR",
    desc: "Surface reviewed venture profiles and eligible opportunities inside DOT's integrated marketplace, keeping public profiles clearly distinct from formal offerings.",
  },
  {
    title: "Capital & Investor Access",
    tag: "Capital",
    desc: "Bring investor readiness, eligibility verification, wallet tracking, and capital workflows into one disciplined environment — keeping non-cash DOT credits separate from financial assets.",
  },
  {
    title: "Collaboration & Live Sessions",
    tag: "Communication",
    desc: "Connect founders, investors, mentors, and operators through direct messaging, live workshops, and ongoing learning media without scattering conversations across disconnected tools.",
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
      <div className="mt-12 flex justify-center">
        <TactileHeroButton to="/start" showCompanion={false}>
          Start building on DOT
        </TactileHeroButton>
      </div>
    </PageShell>
  );
}
