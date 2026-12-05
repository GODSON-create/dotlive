import { useEffect, useRef } from "react";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { resolveNativeDeepLinkPath } from "@dot/mobile-shared";
import { useDotAuth } from "./AuthProvider";
import { getSupabaseClient } from "../lib/supabase";
import { isSupabaseConfigured } from "../lib/env";

/**
 * Listens for universal links (`https://www.dotlive.cv/*`), Ping handoffs,
 * OAuth / email-verification cold-launch callbacks (`dot://auth-callback?code=...`),
 * and environment-specific custom schemes, navigating safely inside Expo Router.
 */
export function DeepLinkBridge() {
  const router = useRouter();
  const { session, loading, refreshBootstrap } = useDotAuth();
  const handledUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (loading) return;

    const handleUrl = async (url: string | null) => {
      if (!url || handledUrlsRef.current.has(url)) return;
      handledUrlsRef.current.add(url);

      let hasActiveSession = Boolean(session);

      // Exchange PKCE code or session hash tokens on cold-start auth callbacks
      if (isSupabaseConfigured() && url.includes("auth-callback")) {
        try {
          const parsed = new URL(url);
          const supabase = getSupabaseClient();
          const code = parsed.searchParams.get("code");
          if (code) {
            const { data, error } = await supabase.auth.exchangeCodeForSession(code);
            if (!error && data.session) {
              hasActiveSession = true;
              await refreshBootstrap();
            }
          } else if (parsed.hash) {
            const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
            const accessToken = hashParams.get("access_token");
            const refreshToken = hashParams.get("refresh_token");
            if (accessToken && refreshToken) {
              const { data, error } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });
              if (!error && data.session) {
                hasActiveSession = true;
                await refreshBootstrap();
              }
            }
          }
        } catch {
          // Ignore malformed auth callback params
        }
      }

      const target = resolveNativeDeepLinkPath(url);
      if (!target) return;
      if (!hasActiveSession && !target.startsWith("/(auth)")) {
        router.replace("/(auth)/sign-in");
        return;
      }
      router.push(target as never);
    };

    Linking.getInitialURL()
      .then((initial) => void handleUrl(initial))
      .catch(() => undefined);

    const sub = Linking.addEventListener("url", (event) => {
      void handleUrl(event.url);
    });

    return () => sub.remove();
  }, [loading, refreshBootstrap, router, session]);

  return null;
}
