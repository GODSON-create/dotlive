import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { TactileHeroButton } from "@/components/dot/DotButtons";

export const Route = createFileRoute("/investors")({
  head: () => ({
    meta: [
      { title: "Investors & Institutions — BUILD by DOT" },
      {
        name: "description",
        content:
          "Discover reviewed ventures on FINDR, evaluate structured traction and readiness signals, connect directly with founders, and manage your investment pipeline in BUILD by DOT.",
      },
      { property: "og:title", content: "BUILD by DOT for Investors & Institutions" },
      {
        property: "og:description",
        content: "Discover stronger ventures, evaluate opportunities faster, and connect directly with founders in BUILD.",
      },
    ],
  }),
  component: InvestorsPage,
});

const features = [
  {
    title: "FINDR Venture Discovery",
    tag: "Marketplace",
    desc: "Browse reviewed venture profiles by sector, stage, and geography on FINDR — BUILD's integrated discovery marketplace — with clear boundaries between public profiles and formal offerings.",
  },
  {
    title: "Structured Readiness Signals",
    tag: "Intelligence",
    desc: "Evaluate businesses faster with consistent operational readiness diagnostics, documented milestones, and evidence-backed traction snapshots.",
  },
  {
    title: "Tiered Diligence Access",
    tag: "Verification",
    desc: "Verified investors and capital partners can request and access investor-tier metrics, supporting evidence, and authorised pitch materials.",
  },
  {
    title: "Direct Founder Conversations",
    tag: "Collaboration",
    desc: "Move from initial interest to structured founder enquiries inside BUILD without chasing scattered email threads or disconnected tools.",
  },
  {
    title: "Built for Every Capital Partner",
    tag: "Institutions",
    desc: "Designed for angels, venture funds, syndicates, DFIs, corporates, and family offices managing discovery, pipelines, and investment journeys.",
  },
  {
    title: "Transparent Standards",
    tag: "Governance",
    desc: "Public venture profiles never imply investment approval, completed due diligence, guaranteed returns, or financial endorsement.",
  },
];

function InvestorsPage() {
  return (
    <PageShell
      eyebrow="Investors & Institutions · BUILD"
      title="Discover stronger ventures and evaluate opportunities faster"
      intro="BUILD helps angels, funds, and institutional partners discover reviewed ventures on FINDR, inspect structured traction, connect with founders, and coordinate with AURION capital rails."
    >
      <FeatureGrid items={features} />
      <div className="mt-12 flex justify-center">
        <TactileHeroButton to="/auth" showCompanion={false}>
          Enter investor workspace
        </TactileHeroButton>
      </div>
    </PageShell>
  );
}
