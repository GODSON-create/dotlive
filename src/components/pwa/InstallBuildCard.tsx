import { CheckCircle2, Download, Monitor, Share, Smartphone } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { usePwaInstall } from "@/lib/pwa";
import { BRAND } from "@/lib/brand";
import { LiveDotSign } from "@/components/dot/DotSymbols";

/**
 * Download & Installation Gateway for BUILD by DOT (§3, §4, §7).
 * Supports one-click PWA installation where the browser exposes `beforeinstallprompt`,
 * detects standalone installed state, and gives honest platform instructions for
 * iOS Safari, Android, Desktop, and the BUILD native mobile experience.
 */
export function InstallBuildCard() {
  const { canPromptInstall, isInstalled, platform, triggerInstall } = usePwaInstall();

  async function handleInstallClick() {
    const outcome = await triggerInstall();
    if (outcome === "accepted") {
      toast.success("Installing BUILD on your device…");
    } else if (outcome === "unavailable") {
      toast.info(
        platform === "ios"
          ? "On iPhone or iPad: tap Share in Safari, then choose 'Add to Home Screen'."
          : "Use your browser menu or address-bar install icon to install BUILD.",
      );
    }
  }

  return (
    <div className="mt-10 rounded-[28px] border border-white/10 bg-bento-dark p-6 text-bento-dark-fg shadow-[0_22px_48px_-24px_rgba(0,0,0,0.65)] sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[11px] font-semibold text-bento-volt">
            <LiveDotSign tone="volt" pulse />
            <span>Install {BRAND.appFullName}</span>
          </span>
          <h2 className="pt-1 font-display text-xl font-bold tracking-[-0.02em] text-white sm:text-2xl">
            Run {BRAND.appName} as an installed app on desktop or mobile
          </h2>
          <p className="text-xs leading-relaxed text-white/70 sm:text-sm">
            {BRAND.appName} launches in its own standalone window with offline connection recovery
            and syncs with your single {BRAND.ecosystemName} ecosystem account.
          </p>
        </div>

        <div className="shrink-0">
          {isInstalled ? (
            <Link
              to="/dashboard"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-bento-volt px-5 text-sm font-bold text-bento-volt-fg transition-transform hover:-translate-y-0.5"
            >
              <CheckCircle2 className="size-4" />
              <span>{BRAND.appName} Installed · Open</span>
            </Link>
          ) : canPromptInstall ? (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-bento-volt px-6 text-sm font-bold text-bento-volt-fg shadow-md transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <Download className="size-4" />
              <span>Install {BRAND.appName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/18 bg-white/[0.07] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.14]"
            >
              <Download className="size-3.5 text-bento-volt" />
              <span>How to install on this device</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-bento-volt">
            <Monitor className="size-4" />
            <span>Desktop (Chrome / Edge)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-white/75">
            Click <strong>Install {BRAND.appName}</strong> above or select the install icon in your
            browser&apos;s address bar to pin <strong>{BRAND.appName}</strong> to your dock or
            taskbar.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-bento-volt">
            <Share className="size-4" />
            <span>iPhone &amp; iPad (Safari)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-white/75">
            Open this page in Safari, tap <strong>Share</strong>, and choose{" "}
            <strong>Add to Home Screen</strong>. The app installs as <strong>{BRAND.appName}</strong>.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-bento-volt">
            <Smartphone className="size-4" />
            <span>Android &amp; Mobile</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-white/75">
            Tap <strong>Install {BRAND.appName}</strong> (or browser menu →{" "}
            <strong>Install app</strong>) for instant home-screen launch, offline recovery, and
            full-viewport execution.
          </p>
        </div>
      </div>
    </div>
  );
}
