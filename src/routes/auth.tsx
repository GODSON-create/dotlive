import { useState, useEffect, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Mail, Loader2, ArrowLeft, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/hooks/use-auth";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { KineticBackdrop } from "@/components/site/KineticBackdrop";
import { DotCapsuleButton } from "@/components/dot/DotButtons";
import { LiveDotSign } from "@/components/dot/DotSymbols";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { consumePendingDeepLink, sanitizeInternalDestination } from "@/lib/ping/deep-links";
import {
  DOT_NATIVE_APP_ID,
  isNativeCapacitorRuntime,
  openExternalInAppBrowser,
} from "@/lib/mobile/capacitor";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: "signin" | "signup" | "otp" | "forgot" } => {
    const raw = search.mode;
    if (raw === "signup" || raw === "otp" || raw === "forgot" || raw === "signin") {
      return { mode: raw };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Sign In — BUILD" },
      { name: "description", content: "Sign in or create your BUILD account with your DOT ecosystem identity." },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "otp" | "otp-verify" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const { mode: searchMode } = Route.useSearch();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<Mode>(() => {
    if (searchMode) return searchMode;
    if (typeof window === "undefined") return "signin";
    const param = new URLSearchParams(window.location.search).get("mode");
    if (param === "signup" || param === "otp" || param === "forgot") return param;
    return "signin";
  });

  useEffect(() => {
    if (searchMode) {
      setMode(searchMode);
    }
  }, [searchMode]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const resolvedDestRef = useRef<string | null>(null);

  function resolvePostAuthDestination(): string {
    if (!resolvedDestRef.current) {
      resolvedDestRef.current = consumePendingDeepLink() ?? "/dashboard";
    }
    return resolvedDestRef.current;
  }

  useEffect(() => {
    if (!loading && user) {
      const target = resolvePostAuthDestination();
      navigate({ to: target as never, replace: true });
    }
  }, [user, loading, navigate]);

  async function handleGoogle() {
    setBusy(true);
    try {
      const next =
        typeof window !== "undefined"
          ? sanitizeInternalDestination(new URLSearchParams(window.location.search).get("next"))
          : null;

      // Inside Android/iOS Capacitor WebViews, Google blocks embedded WebView OAuth
      // (403 disallowed_useragent). Launch Chrome Custom Tabs / Safari View Controller
      // and return via the registered custom app scheme `cv.dotlive.app://auth-callback`.
      if (isNativeCapacitorRuntime()) {
        const callbackUrl = next
          ? `${DOT_NATIVE_APP_ID}://auth-callback?next=${encodeURIComponent(next)}`
          : `${DOT_NATIVE_APP_ID}://auth-callback`;
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: callbackUrl,
            skipBrowserRedirect: true,
          },
        });
        if (error) throw error;
        if (data?.url) {
          await openExternalInAppBrowser(data.url);
          setBusy(false);
          return;
        }
      }

      const redirectUri = next
        ? `${window.location.origin}/auth?next=${encodeURIComponent(next)}`
        : `${window.location.origin}/auth`;
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: redirectUri,
      });
      if (result && "error" in result && result.error) throw result.error;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed.");
      setBusy(false);
    }
  }

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (mode === "signup") {
        const nextDest = resolvePostAuthDestination();
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${nextDest}`,
            data: { name },
          },
        });
        if (error) throw error;
        if (!data.session) {
          toast.success(
            "Account created! Check your email to confirm your address before signing in.",
          );
          setMode("signin");
          return;
        }
        toast.success("Account created! Welcome to BUILD.");
        navigate({ to: nextDest as never, replace: true });
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;

        if (data.user) {
          try {
            await supabase.from("login_audit_log").insert({
              user_id: data.user.id,
              email: data.user.email,
              user_agent: navigator.userAgent,
            });
          } catch {
            // Non-blocking audit write: never prevent authenticated login navigation
          }
        }

        toast.success("Welcome back!");
        navigate({ to: resolvePostAuthDestination() as never, replace: true });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
      toast.success("We sent a 6-digit code to your email.");
      setMode("otp-verify");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send code");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(value: string) {
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token: value,
        type: "email",
      });
      if (error) throw error;

      if (data.user) {
        try {
          await supabase.from("login_audit_log").insert({
            user_id: data.user.id,
            email: data.user.email,
            user_agent: navigator.userAgent,
          });
        } catch {
          // Non-blocking audit write: never prevent authenticated login navigation
        }
      }

      toast.success("Signed in!");
      navigate({ to: resolvePostAuthDestination() as never, replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid code");
      setBusy(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: window.location.origin + "/reset-password",
      });
      if (error) throw error;
      toast.success("Password reset link sent to your email.");
      setMode("signin");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send reset link");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col text-foreground">
      <KineticBackdrop />
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="dot-glass mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full px-4">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <DotCapsuleButton to="/" variant="glass" size="sm">
              Home
            </DotCapsuleButton>
          </div>
        </div>
      </header>
      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-12 pt-6">
        <div className="dot-glass-panel rounded-[32px] p-6 sm:p-8">
          {mode === "otp-verify" ? (
            <div className="space-y-6 text-center">
              <button
                onClick={() => setMode("otp")}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-4" /> Back
              </button>
              <div>
                <h1 className="font-display text-2xl font-bold">Enter your code</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  We sent a 6-digit code to {email}
                </p>
              </div>
              <div className="flex justify-center">
                <InputOTP
                  maxLength={6}
                  value={otp}
                  onChange={(v) => {
                    setOtp(v);
                    if (v.length === 6) handleVerifyOtp(v);
                  }}
                  disabled={busy}
                >
                  <InputOTPGroup>
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <InputOTPSlot key={i} index={i} className="size-12 text-lg" />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              {busy && <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />}
            </div>
          ) : (
            <>
              <div className="mb-6 text-center">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-bg px-3 py-1 text-[11px] font-semibold text-primary">
                  <LiveDotSign tone="volt" />
                  <span>BUILD by DOT · DOT Ecosystem Identity</span>
                </div>
                <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em]">
                  {mode === "signup"
                    ? "Create your BUILD account"
                    : mode === "forgot"
                      ? "Reset password"
                      : mode === "otp"
                        ? "Sign in with email code"
                        : "Sign in to BUILD"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mode === "signup"
                    ? "One DOT ecosystem identity for BUILD on web, desktop, and mobile"
                    : mode === "forgot"
                      ? "We'll email you a reset link"
                      : "Venture-building & execution application"}
                </p>
              </div>

              {(mode === "signin" || mode === "signup") && (
                <>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={handleGoogle}
                    disabled={busy}
                  >
                    <GoogleIcon /> Continue with Google
                  </Button>
                  <div className="my-5 flex items-center gap-3">
                    <span className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">or</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}

              {mode === "forgot" ? (
                <form onSubmit={handleForgot} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                  <Button type="submit" variant="hero" className="w-full" disabled={busy}>
                    {busy ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Mail className="size-4" />
                    )}
                    Send reset link
                  </Button>
                </form>
              ) : mode === "otp" ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                  <Button type="submit" variant="hero" className="w-full" disabled={busy}>
                    {busy ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <KeyRound className="size-4" />
                    )}
                    Send code
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleEmailAuth} className="space-y-4">
                  {mode === "signup" && (
                    <div className="space-y-2">
                      <Label htmlFor="name">Full name</Label>
                      <Input
                        id="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Amara Okafor"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => setMode("forgot")}
                          className="text-xs text-primary hover:underline"
                        >
                          Forgot?
                        </button>
                      )}
                    </div>
                    <Input
                      id="password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>
                  <Button type="submit" variant="hero" className="w-full" disabled={busy}>
                    {busy && <Loader2 className="size-4 animate-spin" />}
                    {mode === "signup" ? "Create account" : "Sign in"}
                  </Button>
                </form>
              )}

              <div className="mt-5 space-y-2 text-center text-sm">
                {mode === "signin" && (
                  <>
                    <button
                      onClick={() => setMode("otp")}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      Sign in with a one-time code instead
                    </button>
                    <p className="text-muted-foreground">
                      New to BUILD?{" "}
                      <button
                        onClick={() => setMode("signup")}
                        className="font-medium text-primary hover:underline"
                      >
                        Create an account
                      </button>
                    </p>
                  </>
                )}
                {mode === "signup" && (
                  <p className="text-muted-foreground">
                    Already have an account?{" "}
                    <button
                      onClick={() => setMode("signin")}
                      className="font-medium text-primary hover:underline"
                    >
                      Sign in
                    </button>
                  </p>
                )}
                {(mode === "forgot" || mode === "otp") && (
                  <button
                    onClick={() => setMode("signin")}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Back to sign in
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
