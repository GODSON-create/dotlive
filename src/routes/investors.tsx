import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { TactileHeroButton } from "@/components/dot/DotButtons";

export const Route = createFileRoute("/investors")({
  head: () => ({
    meta: [
      { title: "Investors & Capital Partners — DOT" },
      {
        name: "description",
        content:
          "Discover approved African ventures on FINDR, review tiered venture evidence, and connect with AURION-backed investor infrastructure.",
      },
      { property: "og:title", content: "DOT for Investors" },
      { property: "og:description", content: "Structured venture discovery on FINDR powered by DOT & AURION." },
    ],
  }),
  component: InvestorsPage,
});

const features = [
  {
    title: "FINDR Discovery",
    tag: "Discovery",
    desc: "Filter approved venture profiles by sector, stage, and geography with clear boundaries between discovery profiles and formal offerings.",
  },
  {
    title: "AVA & Evidence Tiers",
    tag: "Verification",
    desc: "Verified investors unlock investor-tier traction metrics, supporting evidence links, and authorized pitch decks.",
  },
  {
    title: "Direct Founder Comms",
    tag: "Ping",
    desc: "Reach founders directly through Ping messaging threads without fragmented inboxes or duplicate chat records.",
  },
  {
    title: "AURION Capital Infrastructure",
    tag: "Canonical Ledger",
    desc: "Investor eligibility, KYC verification, portfolio records, and verified settlement workflows are canonically managed through AURION.",
  },
  {
    title: "Capital Partners Workspace",
    tag: "Institutions",
    desc: "Purpose-built structure for VCs, Angels, Syndicates, DFIs, Corporates, and Family Offices reviewing African ventures.",
  },
  {
    title: "Transparent Governance",
    tag: "Compliance",
    desc: "Public profiles never imply investment approval, due diligence completion, or guaranteed financial performance.",
  },
];

function InvestorsPage() {
  return (
    <PageShell
      eyebrow="Investors & Capital Partners"
      title="Evaluate verifiable ventures with zero guesswork"
      intro="FINDR surfaces reviewed DOT ventures alongside AURION's canonical investor infrastructure — giving capital partners structured signal and clear governance."
    >
      <FeatureGrid items={features} />
      <div className="mt-12 flex justify-center">
        <TactileHeroButton to="/auth" showCompanion={false}>
          Sign in to investor workspace
        </TactileHeroButton>
      </div>
    </PageShell>
  );
}
