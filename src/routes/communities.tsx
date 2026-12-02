import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { TactileHeroButton } from "@/components/dot/DotButtons";

export const Route = createFileRoute("/communities")({
  head: () => ({
    meta: [
      { title: "Communities & Leaders — DOT | Venture Building & Capital Platform" },
      {
        name: "description",
        content:
          "Join campus hubs, city chapters, industry circles, and execution Foundries on DOT — free for builders and founders, with dedicated tools for community leaders.",
      },
      { property: "og:title", content: "Communities — DOT Venture Building & Capital Platform" },
      {
        property: "og:description",
        content: "Build better and build faster alongside peers, builders, institutions, and community leaders on DOT.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommunitiesPage,
});

const features = [
  {
    title: "University Hubs",
    tag: "Campus",
    desc: "Connect with student founders, technical builders, and innovation hubs launching ventures across campuses.",
  },
  {
    title: "City & Regional Chapters",
    tag: "Local",
    desc: "Meet operators, mentors, and fellow entrepreneurs building businesses in your city and region.",
  },
  {
    title: "Industry Circles",
    tag: "Sector",
    desc: "Exchange playbooks and solve real market bottlenecks with peers working across fintech, logistics, climate, and AI.",
  },
  {
    title: "Execution Foundries",
    tag: "Cohorts",
    desc: "Join structured cohorts like ARISE Foundry built around weekly accountability, peer feedback, and measurable shipping.",
  },
  {
    title: "Builder Collectives",
    tag: "Shipping",
    desc: "Find engineers, product designers, and operators ready to collaborate on real products and move faster together.",
  },
  {
    title: "Community Leader Tools",
    tag: "Leaders",
    desc: "Organise local founders with shareable invite links, member visibility, and structured progression reporting.",
  },
];

function CommunitiesPage() {
  return (
    <PageShell
      eyebrow="Communities & Leaders"
      title="Build faster alongside peers, builders, and community leaders"
      intro="Join free founder and builder communities across campuses, cities, sectors, and execution Foundries — or lead a local ecosystem directly on DOT."
    >
      <FeatureGrid items={features} />
      <div className="mt-12 flex justify-center">
        <TactileHeroButton to="/auth" showCompanion={false}>
          Join DOT communities
        </TactileHeroButton>
      </div>
    </PageShell>
  );
}
