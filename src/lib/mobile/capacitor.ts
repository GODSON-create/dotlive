import { sanitizeInternalDestination } from "@/lib/ping/deep-links";

/**
 * SSR-safe Capacitor native bridge helpers for DOT Android / iOS apps.
 * All native plugin calls are dynamically imported inside client guards so
 * web SSR builds (Nitro/Vercel) never fail or bloat initial web bundles.
 */

export const DOT_NATIVE_APP_ID = "cv.dotlive.app" as const;
export const DOT_CUSTOM_SCHEMES = ["dot:", "cv.dotlive.app:"] as const;
export const DOT_UNIVERSAL_HOSTS = ["dotlive.cv", "www.dotlive.cv"] as const;

export interface ParsedDeepLink {
  path: string;
  isAuthCallback: boolean;
  accessToken?: string;
  refreshToken?: string;
  code?: string;
}

/**
 * Safely parses `dot://...`, `cv.dotlive.app://...`, and `https://dotlive.cv/...` deep links
 * into validated internal app routes (never allows open redirects to external origins).
 */
export function parseDotDeepLinkUrl(rawUrl: string): ParsedDeepLink | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const scheme = parsed.protocol.toLowerCase();
  const host = parsed.hostname.toLowerCase();

  let internalPath = "";
  if (scheme === "dot:" || scheme === "cv.dotlive.app:") {
    // e.g. dot://dot-build-programme?tab=sprint or cv.dotlive.app://auth-callback#access_token=...
    const hostSegment = host ? `/${host}` : "";
    const pathSegment = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
    internalPath = `${hostSegment}${pathSegment}${parsed.search}`;
  } else if (
    (scheme === "https:" || scheme === "http:") &&
    (DOT_UNIVERSAL_HOSTS.includes(host as (typeof DOT_UNIVERSAL_HOSTS)[number]) ||
      host.endsWith(".vercel.app"))
  ) {
    internalPath = `${parsed.pathname}${parsed.search}`;
  } else {
    return null;
  }

  // Extract OAuth / Supabase callback tokens if present
  const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  const accessToken = hashParams.get("access_token") ?? undefined;
  const refreshToken = hashParams.get("refresh_token") ?? undefined;
  const code = parsed.searchParams.get("code") ?? undefined;

  const isAuthCallback =
    internalPath.startsWith("/auth-callback") ||
    internalPath.startsWith("/auth") ||
    Boolean(accessToken && refreshToken) ||
    Boolean(code);

  const nextFromCallback = parsed.searchParams.get("next");
  const safePath = isAuthCallback
    ? (sanitizeInternalDestination(nextFromCallback) ?? "/dashboard")
    : (sanitizeInternalDestination(internalPath) ?? "/dashboard");

  return {
    path: safePath,
    isAuthCallback,
    accessToken,
    refreshToken,
    code,
  };
}

export function isNativeCapacitorRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getNativePlatform(): "android" | "ios" | "web" {
  if (typeof window === "undefined") return "web";
  const cap = (window as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  const platform = cap?.getPlatform?.();
  if (platform === "android" || platform === "ios") return platform;
  return "web";
}

/**
 * Syncs native Android/iOS status bar with DOT's active dark emerald / light alabaster theme.
 */
export async function syncNativeStatusBar(isDark: boolean): Promise<void> {
  if (!isNativeCapacitorRuntime()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    if (getNativePlatform() === "android") {
      await StatusBar.setBackgroundColor({ color: isDark ? "#07130F" : "#F6FAF8" });
    }
  } catch {
    // Non-fatal if plugin is unavailable
  }
}

/**
 * Opens an external URL (e.g. Google OAuth or Paystack) in Chrome Custom Tabs / SFSafariViewController
 * on native mobile so WebView security restrictions (like Google disallowed_useragent) are avoided.
 */
export async function openExternalInAppBrowser(url: string): Promise<void> {
  if (typeof window === "undefined") return;
  if (!isNativeCapacitorRuntime()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url, presentationStyle: "popover" });
  } catch {
    window.location.href = url;
  }
}

/**
 * Requests Android 13+ / iOS push notification permission and returns status + token if granted.
 * Note: Delivering live FCM push messages requires adding `google-services.json` to `android/app/`.
 */
export async function requestNativePushPermissions(): Promise<{
  supported: boolean;
  granted: boolean;
}> {
  if (!isNativeCapacitorRuntime()) return { supported: false, granted: false };
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const status = await PushNotifications.checkPermissions();
    if (status.receive === "granted") {
      await PushNotifications.register();
      return { supported: true, granted: true };
    }
    const req = await PushNotifications.requestPermissions();
    const granted = req.receive === "granted";
    if (granted) {
      await PushNotifications.register();
    }
    return { supported: true, granted };
  } catch {
    return { supported: false, granted: false };
  }
}

/**
 * Captures a photo via native camera (for evidence/document capture) and converts it to a `File`
 * compatible with DOT's existing `uploadDocument()` pipeline.
 */
export async function capturePhotoAsFile(): Promise<File | null> {
  if (!isNativeCapacitorRuntime()) return null;
  try {
    const { Camera, CameraResultType, CameraSource } = await import("@capacitor/camera");
    const photo = await Camera.getPhoto({
      quality: 85,
      allowEditing: false,
      resultType: CameraResultType.Base64,
      source: CameraSource.Prompt,
    });
    if (!photo.base64String) return null;
    const ext = photo.format || "jpeg";
    const mime = `image/${ext === "jpg" ? "jpeg" : ext}`;
    const binary = atob(photo.base64String);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], `dot-capture-${Date.now()}.${ext}`, { type: mime });
  } catch {
    return null;
  }
}
