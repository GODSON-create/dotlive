import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { TactileHeroButton } from "@/components/dot/DotButtons";

export const Route = createFileRoute("/platform")({
  head: () => ({
    meta: [
      { title: "Platform — DOT" },
      {
        name: "description",
        content:
          "The unified architecture of DOT: Venture Registry, AVA Readiness, FINDR Discovery, AURION Financial Infrastructure, Ping Comms & Media, and Community OS.",
      },
      { property: "og:title", content: "The DOT Platform" },
      { property: "og:description", content: "Six integrated capabilities. One minimalist venture platform." },
    ],
  }),
  component: PlatformPage,
});

const pillars = [
  {
    title: "Venture Registry",
    tag: "DOT Core",
    desc: "Structured venture records with co-founder roles, traction evidence, pitch documents, tiered visibility, and an immutable review audit trail.",
  },
  {
    title: "AVA Readiness",
    tag: "Intelligence",
    desc: "Benchmark operational readiness across problem clarity, market traction, product execution, and team depth with structured reassessment.",
  },
  {
    title: "FINDR Discovery",
    tag: "Marketplace",
    desc: "Approved DOT venture profiles surface alongside published AURION offerings with explicit separation between public profiles and formal offerings.",
  },
  {
    title: "AURION Financial Stack",
    tag: "System of Record",
    desc: "Canonical wallet ledgers, verified asset records, investor eligibility, and capital partner infrastructure — strictly separated from non-cash DOT credits.",
  },
  {
    title: "Ping Comms & Media",
    tag: "Communication",
    desc: "Direct founder-to-investor messaging, group channels, and educational media distribution powered natively by Ping without duplicating message storage.",
  },
  {
    title: "Foundries & Community OS",
    tag: "Distribution",
    desc: "Execution cohorts like ARISE Foundry, Builders Challenge milestones, Pitchathons, and vetted university, city, and sector communities.",
  },
];

function PlatformPage() {
  return (
    <PageShell
      eyebrow="The Platform"
      title="Six integrated pillars built for venture progression"
      intro="DOT unites venture operations, AVA readiness, FINDR discovery, AURION financial infrastructure, Ping communications, and founder communities into one coherent system."
    >
      <FeatureGrid items={pillars} />
      <div className="mt-12 flex justify-center">
        <TactileHeroButton to="/start" showCompanion={false}>
          Launch your venture
        </TactileHeroButton>
      </div>
    </PageShell>
  );
}
