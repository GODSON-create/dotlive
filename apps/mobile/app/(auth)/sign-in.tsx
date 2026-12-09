import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { DotScreen } from "../../src/components/ui/DotScreen";
import { DotLogoMark } from "../../src/components/ui/DotLogoMark";
import { DotButton, DotCard, DotInput, DotText } from "../../src/components/ui/DotPrimitives";

type SignInMode = "password" | "otp" | "forgot";

export default function SignInScreen() {
  const router = useRouter();
  const { palette, spacing, radii } = useDotTheme();
  const {
    configured,
    signInWithPassword,
    sendEmailOtp,
    verifyEmailOtp,
    signInWithGoogle,
    sendPasswordReset,
  } = useDotAuth();

  const [mode, setMode] = useState<SignInMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    setNotice(null);
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "password") {
        if (password.length < 6) {
          setError("Enter your password.");
          return;
        }
        await signInWithPassword(email, password);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        router.replace("/");
      } else if (mode === "otp") {
        if (!otpSent) {
          await sendEmailOtp(email);
          setOtpSent(true);
          setNotice("We sent a 6-digit verification code to your email.");
        } else {
          if (otpCode.trim().length < 6) {
            setError("Enter the 6-digit code from your inbox.");
            return;
          }
          await verifyEmailOtp(email, otpCode);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          router.replace("/");
        }
      } else {
        await sendPasswordReset(email);
        setNotice("Password reset instructions have been sent to your email.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DotScreen keyboardAvoiding edges={["top", "bottom"]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={{
            width: 42,
            height: 42,
            borderRadius: radii.pill,
            backgroundColor: palette.surfaceElevated,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="arrow-back" size={20} color={palette.ink} />
        </Pressable>
        <DotLogoMark size={30} />
      </View>

      <View style={{ gap: 6 }}>
        <DotText variant="eyebrow" tone="emerald">
          BUILD BY DOT · ECOSYSTEM IDENTITY
        </DotText>
        <DotText variant="h1">
          {mode === "forgot" ? "Reset your password" : "Sign in to BUILD"}
        </DotText>
        <DotText variant="bodySmall" tone="secondary">
          Sign in with your DOT ecosystem account. Your ventures, network, and programme progress
          stay in sync across BUILD mobile and web.
        </DotText>
      </View>

      {!configured ? (
        <DotCard variant="gold" padding="md" style={{ gap: 6 }}>
          <DotText variant="h3" tone="gold">
            Environment configuration required
          </DotText>
          <DotText variant="bodySmall" tone="secondary">
            Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in
            apps/mobile/.env.local to connect live BUILD authentication.
          </DotText>
        </DotCard>
      ) : null}

      {/* Segmented mode selector */}
      {mode !== "forgot" ? (
        <View
          style={{
            flexDirection: "row",
            padding: 4,
            borderRadius: radii.pill,
            backgroundColor: palette.surfaceElevated,
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          {(["password", "otp"] as const).map((tab) => {
            const selected = mode === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setMode(tab);
                  setError(null);
                  setNotice(null);
                  setOtpSent(false);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: radii.pill,
                  backgroundColor: selected ? palette.surface : "transparent",
                  alignItems: "center",
                }}
              >
                <DotText variant="caption" weight="700" tone={selected ? "primary" : "muted"}>
                  {tab === "password" ? "Email & Password" : "One-Time Code"}
                </DotText>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <DotCard variant="surface" padding="lg" style={{ gap: spacing.md }}>
        <DotInput
          label="Email address"
          placeholder="founder@venture.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          value={email}
          onChangeText={setEmail}
        />

        {mode === "password" ? (
          <DotInput
            label="Password"
            placeholder="Enter your password"
            secureTextEntry
            autoCapitalize="none"
            value={password}
            onChangeText={setPassword}
          />
        ) : null}

        {mode === "otp" && otpSent ? (
          <DotInput
            label="6-digit verification code"
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={8}
            value={otpCode}
            onChangeText={setOtpCode}
            helper="Check your inbox or spam folder for the verification code."
          />
        ) : null}

        {error ? (
          <View
            style={{
              padding: 12,
              borderRadius: radii.inner,
              backgroundColor: palette.dangerSoft,
            }}
          >
            <DotText variant="caption" tone="danger" weight="600">
              {error}
            </DotText>
          </View>
        ) : null}

        {notice ? (
          <View
            style={{
              padding: 12,
              borderRadius: radii.inner,
              backgroundColor: palette.emeraldSoft,
            }}
          >
            <DotText variant="caption" tone="emerald" weight="600">
              {notice}
            </DotText>
          </View>
        ) : null}

        <DotButton
          label={
            mode === "password"
              ? "Sign in"
              : mode === "otp"
                ? otpSent
                  ? "Verify code & enter BUILD"
                  : "Send verification code"
                : "Send reset email"
          }
          loading={busy}
          disabled={!configured}
          onPress={handleSubmit}
        />

        {mode === "password" ? (
          <Pressable
            onPress={() => {
              setMode("forgot");
              setError(null);
              setNotice(null);
            }}
            style={{ alignSelf: "center", paddingVertical: 4 }}
          >
            <DotText variant="caption" tone="secondary" weight="600">
              Forgot password?
            </DotText>
          </Pressable>
        ) : mode === "forgot" ? (
          <Pressable
            onPress={() => {
              setMode("password");
              setError(null);
              setNotice(null);
            }}
            style={{ alignSelf: "center", paddingVertical: 4 }}
          >
            <DotText variant="caption" tone="emerald" weight="600">
              Back to password sign in
            </DotText>
          </Pressable>
        ) : null}
      </DotCard>

      {mode !== "forgot" ? (
        <View style={{ gap: spacing.sm }}>
          <DotButton
            label="Continue with Google"
            variant="secondary"
            disabled={!configured || busy}
            onPress={handleGoogle}
            leftIcon={<Ionicons name="logo-google" size={18} color={palette.ink} />}
          />

          <Pressable
            onPress={() => router.replace("/(auth)/sign-up")}
            style={{ alignItems: "center", paddingVertical: 8 }}
          >
            <DotText variant="bodySmall" tone="secondary">
              New to BUILD?{" "}
              <DotText variant="bodySmall" tone="emerald" weight="700">
                Create account
              </DotText>
            </DotText>
          </Pressable>
        </View>
      ) : null}
    </DotScreen>
  );
}
