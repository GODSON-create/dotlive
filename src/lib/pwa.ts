import { useEffect, useState } from "react";

/**
 * Browser BeforeInstallPromptEvent type for Chromium / Android / Desktop PWA installation.
 */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
let initialized = false;

function notifyListeners() {
  for (const fn of listeners) {
    fn();
  }
}

export function initPwaRuntime(): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    notifyListeners();
  });

  if ("serviceWorker" in navigator) {
    // Register lightweight offline navigation fallback SW without caching authenticated data.
    window.addEventListener(
      "load",
      () => {
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
          // Non-fatal in restrictive webviews or dev environments
        });
      },
      { once: true },
    );
  }
}

export function isStandaloneInstalled(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia = window.matchMedia?.("(display-mode: standalone)")?.matches ?? false;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone,
  );
  return standaloneMedia || iosStandalone;
}

export function detectInstallPlatform(): "ios" | "android" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIOS) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export function usePwaInstall() {
  const [, setTick] = useState(0);
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneInstalled());
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop");

  useEffect(() => {
    initPwaRuntime();
    setInstalled(isStandaloneInstalled());
    setPlatform(detectInstallPlatform());

    const rerender = () => {
      setInstalled(isStandaloneInstalled());
      setTick((t) => t + 1);
    };
    listeners.add(rerender);

    const mq = window.matchMedia?.("(display-mode: standalone)");
    mq?.addEventListener?.("change", rerender);

    return () => {
      listeners.delete(rerender);
      mq?.removeEventListener?.("change", rerender);
    };
  }, []);

  async function triggerInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
    if (!deferredInstallPrompt) return "unavailable";
    try {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === "accepted") {
        deferredInstallPrompt = null;
        notifyListeners();
      }
      return choice.outcome;
    } catch {
      return "unavailable";
    }
  }

  return {
    canPromptInstall: Boolean(deferredInstallPrompt) && !installed,
    isInstalled: installed,
    platform,
    triggerInstall,
  };
}

export function PwaLifecycle() {
  useEffect(() => {
    initPwaRuntime();
  }, []);
  return null;
}
