import type { ConfigContext, ExpoConfig } from "expo/config";

type DotAppEnv = "development" | "staging" | "production";

function resolveAppEnv(): DotAppEnv {
  const raw = (process.env.EXPO_PUBLIC_APP_ENV ?? "development").trim().toLowerCase();
  if (raw === "production") return "production";
  if (raw === "staging") return "staging";
  return "development";
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const appEnv = resolveAppEnv();

  const bundleIdByEnv: Record<DotAppEnv, string> = {
    production: "cv.dotlive.app",
    staging: "cv.dotlive.app.staging",
    development: "cv.dotlive.app.dev",
  };

  const appNameByEnv: Record<DotAppEnv, string> = {
    production: "DOT",
    staging: "DOT Staging",
    development: "DOT Dev",
  };

  const defaultApiUrlByEnv: Record<DotAppEnv, string> = {
    production: "https://www.dotlive.cv",
    staging: "https://dotlive-git-feat-dot-unified-platform-godson-createdotlive.vercel.app",
    development: "http://10.0.2.2:5173",
  };

  const bundleId = bundleIdByEnv[appEnv];
  const apiBaseUrl =
    process.env.EXPO_PUBLIC_DOT_API_URL?.trim().replace(/\/+$/, "") ||
    defaultApiUrlByEnv[appEnv];

  return {
    ...config,
    name: appNameByEnv[appEnv],
    slug: "dot-mobile",
    version: "1.0.0",
    orientation: "portrait",
    scheme: ["dot", "cv.dotlive.app", "dotmobile"],
    userInterfaceStyle: "automatic",
    icon: "./assets/icon.png",
    ios: {
      supportsTablet: true,
      bundleIdentifier: bundleId,
      associatedDomains: ["applinks:dotlive.cv", "applinks:www.dotlive.cv"],
      infoPlist: {
        NSCameraUsageDescription:
          "DOT uses your camera to capture venture media, product demos, and builder profile photos.",
        NSPhotoLibraryUsageDescription:
          "DOT accesses your photo library so you can upload venture visuals and profile images.",
      },
    },
    android: {
      package: bundleId,
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#07120E",
      },
      permissions: [
        "android.permission.CAMERA",
        "android.permission.INTERNET",
        "android.permission.ACCESS_NETWORK_STATE",
        "android.permission.POST_NOTIFICATIONS",
      ],
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: [
            { scheme: "https", host: "dotlive.cv", pathPrefix: "/" },
            { scheme: "https", host: "www.dotlive.cv", pathPrefix: "/" },
          ],
          category: ["BROWSABLE", "DEFAULT"],
        },
      ],
    },
    plugins: [
      "expo-router",
      "expo-secure-store",
      "expo-web-browser",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#07120E",
          image: "./assets/splash-icon.png",
          imageWidth: 180,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      appEnv,
      apiBaseUrl,
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || "",
      supabasePublishableKey:
        process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "",
      eas: {
        projectId: process.env.EAS_PROJECT_ID || undefined,
      },
    },
  };
};
