import { createFileRoute } from "@tanstack/react-router";
import { PageShell, FeatureGrid } from "@/components/site/PageShell";
import { TactileHeroButton } from "@/components/dot/DotButtons";

export const Route = createFileRoute("/communities")({
  head: () => ({
    meta: [
      { title: "Communities — DOT Venture Progression Network" },
      { name: "description", content: "Find and join university, city, industry, interest and builder communities on DOT." },
      { property: "og:title", content: "DOT Communities" },
      { property: "og:description", content: "Find and join founder communities on DOT." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommunitiesPage,
});

const features = [
  { title: "University", tag: "Campus", desc: "Connect with founders and builders launching from campuses across Africa." },
  { title: "City & Region", tag: "Local", desc: "Meet verified operators, mentors, and makers building in your city." },
  { title: "Industry", tag: "Sector", desc: "Collaborate with founders solving problems in fintech, logistics, climate, and AI." },
  { title: "Foundries", tag: "Cohorts", desc: "Join execution-focused Foundries like ARISE with structured accountability." },
  { title: "Builders", tag: "Shipping", desc: "Work alongside product engineers, designers, and operators shipping weekly." },
  { title: "Community OS", tag: "Leaders", desc: "Community leaders get verified invite links, member rosters, and growth insights." },
];

function CommunitiesPage() {
  return (
    <PageShell
      eyebrow="Communities"
      title="Build alongside your people on DOT"
      intro="Sign in to explore vetted founder communities and join as many as fit your venture. Membership is free."
    >
      <FeatureGrid items={features} />
      <div className="mt-12 flex justify-center">
        <TactileHeroButton to="/auth" showCompanion={false}>
          Explore communities
        </TactileHeroButton>
      </div>
    </PageShell>
  );
}
