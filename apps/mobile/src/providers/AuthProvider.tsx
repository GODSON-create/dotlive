import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import * as Network from "expo-network";
import type { Session, User } from "@supabase/supabase-js";
import type { MobileBootstrapResponse } from "@dot/mobile-shared";
import { isSupabaseConfigured, MOBILE_ENV } from "../lib/env";
import { getSupabaseClient } from "../lib/supabase";
import { clearMobileCacheForUser, fetchMobileBootstrap } from "../lib/api";

WebBrowser.maybeCompleteAuthSession();

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  bootstrap: MobileBootstrapResponse | null;
  isOnline: boolean;
  onboardingSkipped: boolean;
  markOnboardingSkipped: () => void;
  refreshBootstrap: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (params: {
    name: string;
    email: string;
    password: string;
  }) => Promise<{ needsEmailVerification: boolean }>;
  sendEmailOtp: (email: string) => Promise<void>;
  verifyEmailOtp: (email: string, token: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function DotAuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [bootstrap, setBootstrap] = useState<MobileBootstrapResponse | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [onboardingSkipped, setOnboardingSkipped] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await fetchMobileBootstrap();
      setBootstrap(data);
    } catch {
      // Keep previous cached state if network momentarily blips
    }
  }, []);

  useEffect(() => {
    let active = true;
    Network.getNetworkStateAsync()
      .then((state) => {
        if (active) setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
      })
      .catch(() => undefined);

    const sub = Network.addNetworkStateListener((state) => {
      if (active) {
        setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
      }
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const supabase = getSupabaseClient();

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        if (data.session?.user) {
          await loadBootstrap();
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (nextSession?.user) {
        setTimeout(() => {
          loadBootstrap().catch(() => undefined);
        }, 0);
      } else {
        setBootstrap(null);
        setOnboardingSkipped(false);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [configured, loadBootstrap]);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(error.message);
    if (data.user) {
      supabase
        .from("login_audit_log")
        .insert({
          user_id: data.user.id,
          email: data.user.email,
          user_agent: "DOT-Mobile-Native",
        })
        .then(() => undefined, () => undefined);
    }
    await loadBootstrap();
  }, [loadBootstrap]);

  const signUpWithEmail = useCallback(
    async ({ name, email, password }: { name: string; email: string; password: string }) => {
      const supabase = getSupabaseClient();
      const redirectTo = AuthSession.makeRedirectUri({
        scheme:
          MOBILE_ENV.appEnv === "production"
            ? "dot"
            : MOBILE_ENV.appEnv === "staging"
              ? "dot-staging"
              : "dot-dev",
        path: "auth-callback",
      });
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: { name: name.trim() },
        },
      });
      if (error) throw new Error(error.message);
      if (data.session) {
        await loadBootstrap();
        return { needsEmailVerification: false };
      }
      return { needsEmailVerification: true };
    },
    [loadBootstrap],
  );

  const sendEmailOtp = useCallback(async (email: string) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });
    if (error) throw new Error(error.message);
  }, []);

  const verifyEmailOtp = useCallback(
    async (email: string, token: string) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: token.trim(),
        type: "email",
      });
      if (error) throw new Error(error.message);
      await loadBootstrap();
    },
    [loadBootstrap],
  );

  const signInWithGoogle = useCallback(async () => {
    const supabase = getSupabaseClient();
    const redirectTo = AuthSession.makeRedirectUri({
      scheme:
        MOBILE_ENV.appEnv === "production"
          ? "dot"
          : MOBILE_ENV.appEnv === "staging"
            ? "dot-staging"
            : "dot-dev",
      path: "auth-callback",
    });

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });
    if (error) throw new Error(error.message);
    if (!data?.url) throw new Error("Unable to initiate Google sign-in.");

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type === "cancel" || result.type === "dismiss") {
      return;
    }
    if (result.type !== "success" || !result.url) {
      throw new Error("Google sign-in did not complete.");
    }

    const parsed = new URL(result.url);
    const code = parsed.searchParams.get("code");
    if (code) {
      const { error: exchErr } = await supabase.auth.exchangeCodeForSession(code);
      if (exchErr) throw new Error(exchErr.message);
      await loadBootstrap();
      return;
    }

    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    if (accessToken && refreshToken) {
      const { error: sessErr } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessErr) throw new Error(sessErr.message);
      await loadBootstrap();
    }
  }, [loadBootstrap]);

  const sendPasswordReset = useCallback(async (email: string) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${MOBILE_ENV.apiBaseUrl}/reset-password`,
    });
    if (error) throw new Error(error.message);
  }, []);

  const signOut = useCallback(async () => {
    const uid = session?.user?.id;
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    if (uid) {
      await clearMobileCacheForUser(uid);
    }
    setSession(null);
    setBootstrap(null);
    setOnboardingSkipped(false);
  }, [session?.user?.id]);

  return (
    <AuthContext.Provider
      value={{
        configured,
        loading,
        session,
        user: session?.user ?? null,
        bootstrap,
        isOnline,
        onboardingSkipped,
        markOnboardingSkipped: () => setOnboardingSkipped(true),
        refreshBootstrap: loadBootstrap,
        signInWithPassword,
        signUpWithEmail,
        sendEmailOtp,
        verifyEmailOtp,
        signInWithGoogle,
        sendPasswordReset,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useDotAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useDotAuth must be used inside DotAuthProvider");
  return ctx;
}
