import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { LiveDotSign } from "@/components/dot/DotSymbols";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — BUILD by DOT" },
      {
        name: "description",
        content:
          "Terms governing use of BUILD by DOT workspaces, FINDR discovery listings, non-cash DOT Credits, and DOT BUILD 2027 participation.",
      },
    ],
  }),
  component: TermsPage,
});

const SECTIONS = [
  {
    title: "1. Application Use & DOT Ecosystem Accounts",
    body: "By accessing or using BUILD (BUILD by DOT, operated by Avantage Group within the DOT technology ecosystem), you agree to provide accurate account information, safeguard your credentials, and use BUILD workspaces in compliance with applicable law. Administrative, investor, and capital partner privileges are granted strictly through authorised verification and review.",
  },
  {
    title: "2. Venture Dossiers & FINDR Discovery Boundary",
    body: "Founders and asset owners remain responsible for the accuracy and legality of all information, metrics, and documents submitted in BUILD. Publication of a venture or asset listing on FINDR reflects profile completeness review only and does NOT constitute investment advice, due diligence completion, financial endorsement, or an approved public securities offering.",
  },
  {
    title: "3. Non-Cash DOT Ecosystem Credits vs. AURION",
    body: "DOT Credits are closed-loop, non-cash utility credits used solely for eligible BUILD workspace features and DOT ecosystem services. DOT Credits are non-withdrawable, non-redeemable for cash, and strictly separate from fiat balances, digital assets, regulated offerings, or custody accounts governed by AURION.",
  },
  {
    title: "4. DOT BUILD 2027 Programme Terms",
    body: "Waitlist registration for DOT BUILD 2027 is free. The stated $100,000 inherent value per admitted participant reflects a programme-value proposition across curriculum, AI tools, execution support, and eligible resources — not a cash grant and not a participation fee. Any separate per-venture application fee ($200 USD or ₦300,000 in Nigeria) applies only to existing venture teams invited to formal venture evaluation. Team matching requires mutual consent and does not automatically grant equity, founder status, or ownership rights. Selection for the advanced 100-venture pathway is strictly merit-based and subject to formal agreements.",
  },
  {
    title: "5. Intellectual Property & User Content",
    body: "You retain ownership of the venture materials, code, and documents you submit to BUILD. You grant Avantage Group and the DOT ecosystem a limited licence to host, process, display according to your chosen visibility settings, and evaluate submitted materials as required to operate BUILD and the programmes you enrol in.",
  },
  {
    title: "6. Enforcement & Suspension",
    body: "We reserve the right to review, request revisions for, suspend, or remove listings or accounts in BUILD that misrepresent facts, violate platform integrity, attempt unauthorised financial manipulation, or abuse other members.",
  },
] as const;

function TermsPage() {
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
            Terms of Service
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Governing access to BUILD by DOT workspaces, FINDR discovery, and DOT BUILD programmes.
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
