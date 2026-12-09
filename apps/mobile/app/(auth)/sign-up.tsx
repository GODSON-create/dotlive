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

export default function SignUpScreen() {
  const router = useRouter();
  const { palette, spacing, radii } = useDotTheme();
  const { configured, signUpWithEmail, signInWithGoogle } = useDotAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  async function handleSignUp() {
    setError(null);
    if (name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!email.trim().includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      const res = await signUpWithEmail({ name, email, password });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (res.needsEmailVerification) {
        setVerificationSent(true);
      } else {
        router.replace("/(onboarding)");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-up failed.");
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

      {verificationSent ? (
        <DotCard variant="hero" padding="lg" style={{ gap: spacing.md, marginTop: spacing.md }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: radii.heroInner,
              backgroundColor: palette.emeraldSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="mail-open-outline" size={24} color={palette.emerald} />
          </View>
          <DotText variant="h1" tone="hero">
            Confirm your email
          </DotText>
          <DotText variant="body" tone="heroMuted">
            We sent a verification link to {email.trim().toLowerCase()}. Open it to activate your
            DOT identity, then return here to sign in.
          </DotText>
          <DotButton
            label="Go to Sign In"
            onPress={() => router.replace("/(auth)/sign-in")}
          />
        </DotCard>
      ) : (
        <>
          <View style={{ gap: 6 }}>
            <DotText variant="eyebrow" tone="gold">
              BUILD BY DOT
            </DotText>
            <DotText variant="h1">Create your BUILD account</DotText>
            <DotText variant="bodySmall" tone="secondary">
              One DOT ecosystem identity gives you access to BUILD venture workspaces, builder
              discovery, learning paths, and cohorts across mobile and web.
            </DotText>
          </View>

          <DotCard variant="surface" padding="lg" style={{ gap: spacing.md }}>
            <DotInput
              label="Full name"
              placeholder="e.g. Adaeze Okafor"
              autoCapitalize="words"
              value={name}
              onChangeText={setName}
            />
            <DotInput
              label="Email address"
              placeholder="you@domain.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
            />
            <DotInput
              label="Password"
              placeholder="At least 8 characters"
              secureTextEntry
              autoCapitalize="none"
              value={password}
              onChangeText={setPassword}
            />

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

            <DotButton
              label="Create BUILD Account"
              loading={busy}
              disabled={!configured}
              onPress={handleSignUp}
            />
          </DotCard>

          <View style={{ gap: spacing.sm }}>
            <DotButton
              label="Continue with Google"
              variant="secondary"
              disabled={!configured || busy}
              onPress={handleGoogle}
              leftIcon={<Ionicons name="logo-google" size={18} color={palette.ink} />}
            />

            <Pressable
              onPress={() => router.replace("/(auth)/sign-in")}
              style={{ alignItems: "center", paddingVertical: 8 }}
            >
              <DotText variant="bodySmall" tone="secondary">
                Already have an account?{" "}
                <DotText variant="bodySmall" tone="emerald" weight="700">
                  Sign in
                </DotText>
              </DotText>
            </Pressable>
          </View>
        </>
      )}
    </DotScreen>
  );
}
