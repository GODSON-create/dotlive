import { useEffect } from "react";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { resolveNativeDeepLinkPath } from "@dot/mobile-shared";
import { useDotAuth } from "./AuthProvider";

/**
 * Listens for universal links (`https://www.dotlive.cv/*`), Ping handoffs,
 * and custom scheme links (`dot://`, `cv.dotlive.app://`) and navigates cleanly
 * inside Expo Router without ever accepting unvalidated external destinations.
 */
export function DeepLinkBridge() {
  const router = useRouter();
  const { session, loading } = useDotAuth();

  useEffect(() => {
    if (loading) return;

    const handleUrl = (url: string | null) => {
      if (!url) return;
      const target = resolveNativeDeepLinkPath(url);
      if (!target) return;
      if (!session && !target.startsWith("/(auth)")) {
        router.replace("/(auth)/sign-in");
        return;
      }
      router.push(target as never);
    };

    Linking.getInitialURL()
      .then((initial) => handleUrl(initial))
      .catch(() => undefined);

    const sub = Linking.addEventListener("url", (event) => {
      handleUrl(event.url);
    });

    return () => sub.remove();
  }, [loading, router, session]);

  return null;
}
