import type { CapacitorConfig } from "@capacitor/cli";

/**
 * DOT Mobile Capacitor Configuration (Android primary, iOS ready).
 *
 * Architecture note:
 * DOT runs on TanStack Start SSR + Nitro (Vercel) with authenticated `createServerFn` RPCs
 * and `/api/*` endpoints. Capacitor therefore connects to the live/preview DOT server origin
 * (`CAPACITOR_SERVER_URL`, defaulting to `https://dotlive.cv`) while bundling `mobile-shell/`
 * as an offline/connectivity recovery shell (`errorPath: "index.html"`).
 *
 * Set `CAPACITOR_SERVER_URL` before running `npx cap sync android` to target a Vercel preview
 * deployment or local LAN dev server during internal QA testing.
 */
const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim() || "https://www.dotlive.cv";
const isCleartextLocal =
  serverUrl.startsWith("http://10.") ||
  serverUrl.startsWith("http://192.168.") ||
  serverUrl.startsWith("http://localhost") ||
  serverUrl.startsWith("http://127.0.0.1");

const config: CapacitorConfig = {
  appId: "cv.dotlive.app",
  appName: "BUILD",
  webDir: "mobile-shell",
  backgroundColor: "#07130F",
  server: {
    url: serverUrl,
    cleartext: isCleartextLocal,
    errorPath: "index.html",
    allowNavigation: [
      "www.dotlive.cv",
      "dotlive.cv",
      "*.dotlive.cv",
      "*.vercel.app",
      "*.supabase.co",
      "*.paystack.co",
      "*.paystack.com",
    ],
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#07130F",
    captureInput: true,
    webContentsDebuggingEnabled: process.env.NODE_ENV !== "production",
  },
  ios: {
    backgroundColor: "#07130F",
    contentInset: "automatic",
    scheme: "DOT",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: "#07130F",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
      style: "DARK",
      backgroundColor: "#07130F",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
