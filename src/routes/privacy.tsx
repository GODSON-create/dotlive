import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { LiveDotSign } from "@/components/dot/DotSymbols";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — DOT" },
      {
        name: "description",
        content:
          "How DOT collects, uses, protects, and governs personal, venture, and programme data across the DOT platform.",
      },
    ],
  }),
  component: PrivacyPage,
});

const SECTIONS = [
  {
    title: "1. Scope & Data Controller",
    body: "DOT is operated by Avantage Group as a unified venture-building and capital platform. This Privacy Policy explains how we collect, process, store, and protect information when you visit DOT, create an account, build venture dossiers, register for DOT BUILD 2027, or interact with FINDR.",
  },
  {
    title: "2. Information We Collect",
    body: "We collect account credentials and profile details you provide (such as name, email address, DOT ID, role selections, bio, and links), venture dossier content you choose to upload (descriptions, traction snapshots, milestones, and supporting files), programme waitlist or cohort submissions, and operational security telemetry such as authentication audit logs.",
  },
  {
    title: "3. Visibility Controls & Data Separation",
    body: "Founders control section-level visibility tiers (Public, Investor, or Private) on their venture dossiers. Private records remain restricted to authorised team members and DOT reviewers. Investor-tier records are accessible only to verified investor or capital partner accounts. Non-cash DOT platform credits are tracked independently from financial custody or investment accounts governed by AURION.",
  },
  {
    title: "4. How We Use Information",
    body: "We use your information to authenticate access, operate venture workspaces and FINDR discovery, administer DOT BUILD 2027 admissions and team matching (strictly on mutual consent), process credit purchases through approved payment processors, maintain immutable audit trails, and prevent fraud or unauthorised access.",
  },
  {
    title: "5. Ecosystem Integrations",
    body: "DOT integrates with capabilities across the wider Avantage ecosystem — including GRIOT (AI assistance), Ping (communication and distribution), AURION (wallet and financial infrastructure), and FINDR (discovery). Data is shared across integrated capabilities only as required to deliver requested features and under strict role and permission checks.",
  },
  {
    title: "6. Retention, Security & Your Rights",
    body: "We apply role-based access controls, row-level database security, and signed time-limited storage URLs for uploaded documents. Financial ledger entries and administrative audit logs are retained as append-only records for accounting and compliance integrity. You may update your profile details at any time inside your workspace or request account assistance through official DOT support channels.",
  },
] as const;

function PrivacyPage() {
  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />
      <SiteHeader />

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 lg:py-16">
        <div className="dot-glass-panel rounded-[32px] p-6 sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-xs font-semibold text-primary">
            <LiveDotSign tone="emerald" />
            <span>Legal &amp; Governance</span>
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Effective for DOT web and mobile workspaces operated by Avantage Group.
          </p>

          <div className="mt-8 space-y-6 border-t border-border pt-8">
            {SECTIONS.map((s) => (
              <section key={s.title} className="space-y-2">
                <h2 className="font-display text-lg font-bold text-foreground">{s.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </section>
            ))}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
