import React from "react";
import { Stack } from "expo-router";
import { useDotTheme } from "../../src/theme/ThemeProvider";

export default function AuthStackLayout() {
  const { palette } = useDotTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.canvas },
        animation: "slide_from_right",
      }}
    />
  );
}
