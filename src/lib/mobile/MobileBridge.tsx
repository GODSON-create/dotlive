import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { WifiOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isNativeCapacitorRuntime, parseDotDeepLinkUrl, syncNativeStatusBar } from "./capacitor";

/**
 * Native Capacitor lifecycle & connectivity bridge mounted in `__root.tsx`.
 * - Handles Android hardware back button cleanly through TanStack Router history
 * - Handles `dot://`, `cv.dotlive.app://`, and `https://dotlive.cv/*` deep links & OAuth callbacks
 * - Syncs Android status bar with DOT's active dark/light theme
 * - Hides native splash screen cleanly once interactive
 * - Renders a live offline banner on both mobile web and Android when network drops
 */
export function MobileBridge() {
  const router = useRouter();
  const [isOffline, setIsOffline] = useState(false);

  // 1. Network / Offline detection (Capacitor Network + browser fallback)
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOffline(!navigator.onLine);

    const handleOnline = () => {
      setIsOffline(false);
      router.invalidate();
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    let removeCapNet: (() => void) | undefined;
    if (isNativeCapacitorRuntime()) {
      void import("@capacitor/network")
        .then(async ({ Network }) => {
          const status = await Network.getStatus();
          setIsOffline(!status.connected);
          const listener = await Network.addListener("networkStatusChange", (st) => {
            setIsOffline(!st.connected);
            if (st.connected) {
              router.invalidate();
              toast.success("Connection restored.");
            }
          });
          removeCapNet = () => {
            void listener.remove();
          };
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      removeCapNet?.();
    };
  }, [router]);

  // 2. Native Splash Screen, Status Bar Theme Sync, Back Button & Deep Links
  useEffect(() => {
    if (!isNativeCapacitorRuntime()) return;

    // Sync initial status bar + watch dark-class toggles
    const syncTheme = () => {
      const isDark = document.documentElement.classList.contains("dark");
      void syncNativeStatusBar(isDark);
    };
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    // Hide splash screen smoothly
    void import("@capacitor/splash-screen")
      .then(({ SplashScreen }) => SplashScreen.hide())
      .catch(() => undefined);

    let removeBackListener: (() => void) | undefined;
    let removeUrlListener: (() => void) | undefined;

    void import("@capacitor/app")
      .then(async ({ App }) => {
        const backSub = await App.addListener("backButton", ({ canGoBack }) => {
          const currentPath = window.location.pathname;
          const isRootScreen =
            currentPath === "/" || currentPath === "/dashboard" || currentPath === "/auth";
          if (canGoBack && !isRootScreen) {
            window.history.back();
          } else {
            void App.minimizeApp();
          }
        });
        removeBackListener = () => {
          void backSub.remove();
        };

        const urlSub = await App.addListener("appUrlOpen", async ({ url }) => {
          const parsed = parseDotDeepLinkUrl(url);
          if (!parsed) return;

          if (parsed.isAuthCallback) {
            try {
              if (parsed.accessToken && parsed.refreshToken) {
                await supabase.auth.setSession({
                  access_token: parsed.accessToken,
                  refresh_token: parsed.refreshToken,
                });
              } else if (parsed.code) {
                await supabase.auth.exchangeCodeForSession(parsed.code);
              }
              const { Browser } = await import("@capacitor/browser");
              await Browser.close().catch(() => undefined);
            } catch {
              toast.error("Could not complete sign-in from deep link.");
            }
          }

          void router.navigate({ to: parsed.path as never });
        });
        removeUrlListener = () => {
          void urlSub.remove();
        };
      })
      .catch(() => undefined);

    return () => {
      observer.disconnect();
      removeBackListener?.();
      removeUrlListener?.();
    };
  }, [router]);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] flex items-center justify-between gap-3 bg-destructive px-4 py-2 text-xs font-semibold text-destructive-foreground shadow-md"
      style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
    >
      <div className="flex items-center gap-2">
        <WifiOff className="size-3.5 shrink-0" />
        <span>You are offline. Changes require an active connection to sync with BUILD.</span>
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25"
      >
        <RefreshCw className="size-3" />
        Retry
      </button>
    </div>
  );
}
