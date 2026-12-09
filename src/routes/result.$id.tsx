import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Gauge,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatDot, formatNaira } from "@/lib/constants";
import { toast } from "sonner";
import { Logo } from "@/components/site/Logo";

export const Route = createFileRoute("/result/$id")({
  head: () => ({
    meta: [
      { title: "BUILD Venture Intelligence Recap — BUILD by DOT" },
      { name: "description", content: "View this AVA operational readiness recap on BUILD by DOT." },
    ],
  }),
  component: ResultPage,
});

type ShareFormat = "story" | "post" | "linkedin" | "twitter";

const SHARE_FORMAT_SPECS: Record<
  ShareFormat,
  { label: string; width: number; height: number; previewClass: string }
> = {
  story: { label: "IG Story", width: 1080, height: 1920, previewClass: "aspect-[9/16] max-w-[360px]" },
  post: { label: "IG Post", width: 1080, height: 1080, previewClass: "aspect-square max-w-[400px]" },
  linkedin: { label: "LinkedIn", width: 1200, height: 627, previewClass: "aspect-[1200/627] max-w-[480px]" },
  twitter: { label: "X Card", width: 1200, height: 675, previewClass: "aspect-[16/9] max-w-[480px]" },
};

function ResultPage() {
  const { id } = Route.useParams();
  const [activeSlide, setActiveSlide] = useState(0);
  const [shareFormat, setShareFormat] = useState<ShareFormat>("story");

  const { data: assessment, isLoading } = useQuery({
    queryKey: ["public-assessment", id],
    queryFn: async () => {
      const { data: assessmentData, error: assessmentErr } = await supabase
        .from("assessments")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (assessmentErr) throw assessmentErr;
      if (!assessmentData) return null;

      const { data: profileData, error: profileErr } = await supabase
        .from("profiles")
        .select("name, dot_id")
        .eq("id", assessmentData.user_id)
        .maybeSingle();

      if (profileErr) throw profileErr;

      return {
        ...assessmentData,
        profiles: profileData || null,
      };
    },
  });

  const { data: founderProfile } = useQuery({
    queryKey: ["public-founder-profile", assessment?.user_id],
    enabled: !!assessment?.user_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("founder_profiles")
        .select("*")
        .eq("user_id", assessment!.user_id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  const founderName = assessment?.profiles?.name || "Founder";
  const ventureName = founderProfile?.venture_name || "Venture";
  const archetype = assessment?.founder_archetype || "Venture Builder";
  const vantagePoint = Number(assessment?.vantage_point ?? 0);
  const currentValuation = Number(assessment?.current_valuation ?? 0);
  const potentialValuation = Number(assessment?.potential_valuation ?? 0);
  const fundability = Number(assessment?.fundability ?? 0);
  const unicornPotential = Number(assessment?.unicorn_potential ?? 0);
  const industry = founderProfile?.industry || "Technology";

  const slides = useMemo(() => {
    if (!assessment) return [];
    return [
      {
        title: "FOUNDER ARCHETYPE",
        content: (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className="mb-5 flex size-20 items-center justify-center rounded-full border border-bento-volt/40 bg-bento-volt/15 shadow-lg">
              <Award className="size-9 text-bento-volt" />
            </div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-bento-volt">
              Meet the Founder
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-white">{founderName}</h2>
            <p className="mt-1 text-sm text-white/70">
              Building {ventureName} ({industry})
            </p>
            <div className="mt-5 rounded-2xl border border-white/15 bg-white/[0.05] px-5 py-3">
              <span className="block font-mono text-[10px] font-medium uppercase tracking-widest text-white/60">
                Archetype
              </span>
              <span className="font-display text-lg font-bold text-gold">{archetype}</span>
            </div>
          </div>
        ),
      },
      {
        title: "AVA READINESS SCORE",
        content: (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <Gauge className="size-14 text-bento-volt" />
            <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-bento-volt">
              Measurable Readiness
            </p>
            <h2 className="mt-2 font-display text-5xl font-black text-white tabular-nums">
              {formatDot(vantagePoint)}
            </h2>
            <p className="mt-1 text-sm text-white/70">AVA Operational Score / 1,000</p>
            <p className="mt-5 max-w-xs text-xs leading-relaxed text-white/70">
              Computed from structured self-assessment responses across nine operational venture
              pillars inside BUILD.
            </p>
          </div>
        ),
      },
      {
        title: "MODELLED BENCHMARK",
        content: (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <TrendingUp className="size-12 text-gold" />
            <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-gold">
              Model Estimate (Not a Valuation)
            </p>
            <h2 className="mt-2 font-display text-3xl font-black text-white tabular-nums">
              {formatNaira(currentValuation)}
            </h2>
            <p className="mt-1 text-xs text-white/65">Current baseline model output</p>

            <div className="mt-5 flex items-center justify-center gap-2">
              <span className="h-px w-8 bg-white/20" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-white/55">
                Modelled Upside
              </span>
              <span className="h-px w-8 bg-white/20" />
            </div>

            <h3 className="mt-2 font-display text-2xl font-bold text-bento-volt tabular-nums">
              {formatNaira(potentialValuation)}
            </h3>
            <p className="text-xs text-white/65">Indicative scenario after full validation</p>
          </div>
        ),
      },
      {
        title: "FUNDABILITY PROFILE",
        content: (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className="grid w-full max-w-xs grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/15 bg-white/[0.05] p-4">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-white/60">
                  Fundability
                </span>
                <span className="mt-1 block font-display text-2xl font-extrabold text-white tabular-nums">
                  {fundability}%
                </span>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/[0.05] p-4">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-white/60">
                  Scale Signal
                </span>
                <span className="mt-1 block font-display text-2xl font-extrabold text-bento-volt tabular-nums">
                  {Number.isFinite(unicornPotential) ? unicornPotential.toFixed(1) : "0.0"}%
                </span>
              </div>
            </div>
            <div className="mt-6 max-w-xs rounded-xl border border-white/10 bg-white/[0.04] p-4 text-xs leading-relaxed text-white/75">
              Strengthen {industry} validation evidence and complete your canonical DOT venture
              dossier before investor outreach.
            </div>
          </div>
        ),
      },
    ];
  }, [
    assessment,
    founderName,
    ventureName,
    industry,
    archetype,
    vantagePoint,
    currentValuation,
    potentialValuation,
    fundability,
    unicornPotential,
  ]);

  const shareText = `Check out ${ventureName}'s AVA Readiness Recap on BUILD by DOT — AVA Score: ${formatDot(vantagePoint)} / 1,000 (${archetype}).`;

  function copyLink() {
    navigator.clipboard.writeText(shareUrl);
    toast.success("Link copied to clipboard!");
  }

  function shareWhatsApp() {
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  function shareTwitter() {
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  function shareLinkedIn() {
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  function downloadCardAsImage() {
    const spec = SHARE_FORMAT_SPECS[shareFormat];
    const canvas = document.createElement("canvas");
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = spec.width;
    const h = spec.height;
    const isLandscape = w > h;
    const pad = Math.round(w * 0.065);

    // Obsidian canvas background
    ctx.fillStyle = "#0e1513";
    ctx.fillRect(0, 0, w, h);

    // Subtle volt & gold radial glows
    const g1 = ctx.createRadialGradient(w * 0.85, h * 0.15, 20, w * 0.85, h * 0.15, w * 0.55);
    g1.addColorStop(0, "rgba(181, 241, 78, 0.14)");
    g1.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.15, h * 0.88, 20, w * 0.15, h * 0.88, w * 0.5);
    g2.addColorStop(0, "rgba(218, 179, 89, 0.12)");
    g2.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    const drawRoundRect = (
      x: number,
      y: number,
      rw: number,
      rh: number,
      r: number,
      fill: string,
      stroke: string,
    ) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, rw, rh, r);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    // Header row
    ctx.fillStyle = "#b5f14e";
    ctx.font = `700 ${isLandscape ? 20 : 24}px sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText("BUILD BY DOT · VENTURE INTELLIGENCE RECAP", pad, pad + 18);

    ctx.fillStyle = "#dab359";
    ctx.textAlign = "right";
    ctx.fillText(`#${assessment?.profiles?.dot_id || "MEMBER"}`, w - pad, pad + 18);

    // Title block
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${isLandscape ? 48 : 62}px sans-serif`;
    ctx.fillText(founderName, pad, pad + (isLandscape ? 92 : 135));

    ctx.fillStyle = "#a3b5ad";
    ctx.font = `500 ${isLandscape ? 24 : 32}px sans-serif`;
    ctx.fillText(`Building ${ventureName} · ${industry}`, pad, pad + (isLandscape ? 132 : 185));

    if (isLandscape) {
      const cardY = pad + 170;
      const cardH = h - cardY - pad - 56;
      const colW = Math.floor((w - pad * 2 - 48) / 3);

      drawRoundRect(pad, cardY, colW, cardH, 24, "#15211d", "rgba(181, 241, 78, 0.28)");
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 18px sans-serif";
      ctx.fillText("AVA SCORE", pad + 26, cardY + 52);
      ctx.fillStyle = "#b5f14e";
      ctx.font = "800 58px sans-serif";
      ctx.fillText(`${vantagePoint}`, pad + 26, cardY + 128);
      ctx.fillStyle = "#8a9d95";
      ctx.font = "600 20px sans-serif";
      ctx.fillText("out of 1,000", pad + 26, cardY + 168);

      const col2X = pad + colW + 24;
      drawRoundRect(col2X, cardY, colW, cardH, 24, "#15211d", "rgba(218, 179, 89, 0.28)");
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 18px sans-serif";
      ctx.fillText("ARCHETYPE", col2X + 26, cardY + 52);
      ctx.fillStyle = "#dab359";
      ctx.font = "700 32px sans-serif";
      ctx.fillText(archetype, col2X + 26, cardY + 115);
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 20px sans-serif";
      ctx.fillText(`Fundability: ${fundability}%`, col2X + 26, cardY + 168);

      const col3X = col2X + colW + 24;
      drawRoundRect(col3X, cardY, colW, cardH, 24, "#15211d", "rgba(255, 255, 255, 0.14)");
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 18px sans-serif";
      ctx.fillText("MODEL ESTIMATE", col3X + 26, cardY + 52);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 34px sans-serif";
      ctx.fillText(formatNaira(currentValuation), col3X + 26, cardY + 118);
      ctx.fillStyle = "#8a9d95";
      ctx.font = "500 16px sans-serif";
      ctx.fillText("Model output · not a formal valuation", col3X + 26, cardY + 168);
    } else {
      const boxW = w - pad * 2;
      const halfW = Math.floor((boxW - 28) / 2);
      const y1 = pad + 240;
      const boxH = h > 1400 ? 230 : 175;

      drawRoundRect(pad, y1, boxW, boxH, 28, "#15211d", "rgba(181, 241, 78, 0.3)");
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 22px sans-serif";
      ctx.fillText("FOUNDER ARCHETYPE", pad + 36, y1 + 58);
      ctx.fillStyle = "#dab359";
      ctx.font = "800 46px sans-serif";
      ctx.fillText(archetype, pad + 36, y1 + 132);

      const y2 = y1 + boxH + 28;
      drawRoundRect(pad, y2, halfW, boxH, 28, "#15211d", "rgba(255, 255, 255, 0.12)");
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 20px sans-serif";
      ctx.fillText("AVA SCORE", pad + 32, y2 + 56);
      ctx.fillStyle = "#b5f14e";
      ctx.font = "800 66px sans-serif";
      ctx.fillText(`${vantagePoint}`, pad + 32, y2 + 138);

      drawRoundRect(pad + halfW + 28, y2, halfW, boxH, 28, "#15211d", "rgba(255, 255, 255, 0.12)");
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 20px sans-serif";
      ctx.fillText("FUNDABILITY", pad + halfW + 60, y2 + 56);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 66px sans-serif";
      ctx.fillText(`${fundability}%`, pad + halfW + 60, y2 + 138);

      const y3 = y2 + boxH + 28;
      drawRoundRect(pad, y3, boxW, boxH, 28, "#15211d", "rgba(218, 179, 89, 0.25)");
      ctx.fillStyle = "#a3b5ad";
      ctx.font = "600 20px sans-serif";
      ctx.fillText("MODEL ESTIMATE (NOT A FORMAL VALUATION)", pad + 36, y3 + 56);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 54px sans-serif";
      ctx.fillText(formatNaira(currentValuation), pad + 36, y3 + 132);
    }

    // Footer
    ctx.fillStyle = "#8a9d95";
    ctx.font = `500 ${isLandscape ? 18 : 22}px sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(`dotlive.cv/result/${id}`, pad, h - pad + 4);

    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${isLandscape ? 24 : 30}px sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText("BUILD by DOT", w - pad, h - pad + 4);

    const link = document.createElement("a");
    link.download = `${ventureName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${shareFormat}-recap.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-2">
          <Sparkles className="size-8 animate-spin text-primary" />
          <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Loading Venture Recap...
          </p>
        </div>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center text-foreground">
        <Logo />
        <h1 className="mt-8 font-display text-2xl font-bold">Recap Not Found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This assessment recap may have been removed or requires workspace authentication.
        </p>
        <Button variant="hero" className="mt-6" asChild>
          <Link to="/">Go Home</Link>
        </Button>
      </div>
    );
  }

  const activeFormatSpec = SHARE_FORMAT_SPECS[shareFormat];

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-border px-4 py-4">
        <Logo />
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
          BUILD Venture Intelligence
        </span>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-8 md:py-16 lg:grid-cols-12">
        {/* Preview Card */}
        <div className="flex flex-col items-center lg:col-span-6">
          <div
            className={`relative w-full overflow-hidden rounded-[28px] border-2 border-border bg-bento-dark shadow-2xl ${activeFormatSpec.previewClass}`}
          >
            <div className="absolute left-4 right-4 top-4 z-10 flex gap-1.5">
              {slides.map((_, i) => (
                <div
                  key={i}
                  className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                    i === activeSlide ? "bg-bento-volt" : "bg-white/20"
                  }`}
                />
              ))}
            </div>

            <div className="relative flex h-full flex-col justify-between overflow-hidden bg-bento-dark p-6 sm:p-8">
              <div className="mt-4 flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-white/55">
                  BUILD RECAP
                </span>
                <span className="font-mono text-[10px] font-semibold text-bento-volt">
                  #{assessment.profiles?.dot_id || "MEMBER"}
                </span>
              </div>

              <div className="my-auto">{slides[activeSlide]?.content}</div>

              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="font-mono text-[9px] font-semibold text-white/50">
                  dotlive.cv/result/{id}
                </span>
                <span className="font-display text-[11px] font-black tracking-tight text-white">
                  BUILD by DOT
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-6">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous slide"
              className="rounded-full"
              onClick={() => setActiveSlide((prev) => Math.max(0, prev - 1))}
              disabled={activeSlide === 0}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-xs font-semibold text-muted-foreground">
              Slide {activeSlide + 1} of {slides.length}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next slide"
              className="rounded-full"
              onClick={() => setActiveSlide((prev) => Math.min(slides.length - 1, prev + 1))}
              disabled={activeSlide === slides.length - 1}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        {/* Share controls */}
        <div className="space-y-8 lg:col-span-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="size-3" />
              Shareable Readiness Card
            </span>
            <h1 className="mt-4 font-display text-4xl font-black leading-tight text-foreground sm:text-5xl">
              Share Your <span className="text-primary">BUILD Recap.</span>
            </h1>
            <p className="mt-3 max-w-lg text-sm text-muted-foreground">
              Export a cleanly sized PNG card for your preferred channel or share your recap link
              directly.
            </p>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Export Format ({activeFormatSpec.width}×{activeFormatSpec.height})
            </label>
            <div className="grid max-w-md grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(SHARE_FORMAT_SPECS) as ShareFormat[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setShareFormat(key)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    shareFormat === key
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/50"
                  }`}
                >
                  {SHARE_FORMAT_SPECS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid max-w-md gap-3">
            <Button
              onClick={downloadCardAsImage}
              variant="hero"
              className="w-full py-6 text-sm font-bold shadow-soft"
            >
              <Download className="mr-2 size-4" /> Download {activeFormatSpec.label} PNG
            </Button>

            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={shareWhatsApp}
                className="w-full bg-[#128C7E] py-5 text-xs font-bold text-white hover:bg-[#075E54]"
              >
                WhatsApp
              </Button>
              <Button
                onClick={shareLinkedIn}
                className="w-full bg-[#0A66C2] py-5 text-xs font-bold text-white hover:bg-[#004182]"
              >
                LinkedIn
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={shareTwitter}
                className="w-full bg-foreground py-5 text-xs font-bold text-background hover:bg-foreground/90"
              >
                Twitter / X
              </Button>
              <Button
                onClick={copyLink}
                variant="outline"
                className="w-full py-5 text-xs"
              >
                <Copy className="mr-1.5 size-3.5" /> Copy Link
              </Button>
            </div>
          </div>

          <div className="h-px max-w-md bg-border" />

          <div className="max-w-md rounded-2xl border border-dashed border-border bg-muted/20 p-6 shadow-sm">
            <h3 className="font-display font-semibold text-foreground">
              Benchmark your venture on BUILD
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Create your free BUILD account to structure your venture dossier, run an AVA readiness
              assessment, and explore DOT BUILD 2027.
            </p>
            <Button variant="hero" className="mt-4 w-full" asChild>
              <Link to="/start">
                Get BUILD <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
