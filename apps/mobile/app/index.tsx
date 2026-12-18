import React from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { useDotAuth } from "../src/providers/AuthProvider";
import { useDotTheme } from "../src/theme/ThemeProvider";
import { DotLogoMark } from "../src/components/ui/DotLogoMark";

export default function EntryGateScreen() {
  const { loading, session, bootstrap, onboardingSkipped } = useDotAuth();
  const { palette } = useDotTheme();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.canvas,
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
        }}
      >
        <DotLogoMark size={54} />
        <ActivityIndicator color={palette.emerald} />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (bootstrap && !bootstrap.onboardingCompleted && !onboardingSkipped) {
    return <Redirect href="/(onboarding)" />;
  }

  return <Redirect href="/(tabs)" />;
}
