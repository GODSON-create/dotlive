import React from "react";
import { Stack } from "expo-router";
import { useDotTheme } from "../../src/theme/ThemeProvider";

export default function OnboardingLayout() {
  const { palette } = useDotTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.canvas },
      }}
    />
  );
}
