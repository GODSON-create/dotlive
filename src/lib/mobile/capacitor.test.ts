import { describe, expect, it } from "vitest";
import {
  DOT_NATIVE_APP_ID,
  getNativePlatform,
  isNativeCapacitorRuntime,
  parseDotDeepLinkUrl,
} from "./capacitor";

describe("DOT Mobile Capacitor bridge & deep-link security", () => {
  it("parses custom dot:// deep links to internal DOT routes", () => {
    const parsed = parseDotDeepLinkUrl("dot://dot-build-programme?tab=sprint");
    expect(parsed).not.toBeNull();
    expect(parsed?.path).toBe("/dot-build-programme?tab=sprint");
    expect(parsed?.isAuthCallback).toBe(false);
  });

  it("parses HTTPS universal links for dotlive.cv and Vercel preview hosts", () => {
    const prod = parseDotDeepLinkUrl("https://dotlive.cv/scholarship#waitlist");
    expect(prod?.path).toBe("/scholarship");

    const preview = parseDotDeepLinkUrl("https://dotlive-preview.vercel.app/wallet");
    expect(preview?.path).toBe("/wallet");
  });

  it("extracts Supabase OAuth callback tokens from cv.dotlive.app://auth-callback", () => {
    const authLink = parseDotDeepLinkUrl(
      "cv.dotlive.app://auth-callback?next=/dot-build-programme#access_token=abc123&refresh_token=ref456",
    );
    expect(authLink).not.toBeNull();
    expect(authLink?.isAuthCallback).toBe(true);
    expect(authLink?.accessToken).toBe("abc123");
    expect(authLink?.refreshToken).toBe("ref456");
    expect(authLink?.path).toBe("/dot-build-programme");
  });

  it("blocks untrusted external domains from triggering deep-link navigation", () => {
    expect(parseDotDeepLinkUrl("https://evil.example.com/phishing")).toBeNull();
    expect(parseDotDeepLinkUrl("javascript:alert(1)")).toBeNull();
    expect(parseDotDeepLinkUrl("not-a-valid-url")).toBeNull();
  });

  it("reports web platform safely outside native Capacitor runtime", () => {
    expect(DOT_NATIVE_APP_ID).toBe("cv.dotlive.app");
    expect(isNativeCapacitorRuntime()).toBe(false);
    expect(getNativePlatform()).toBe("web");
  });
});
