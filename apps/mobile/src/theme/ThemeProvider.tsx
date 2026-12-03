import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DOT_PALETTES,
  DOT_RADII,
  DOT_SPACING,
  DOT_TYPOGRAPHY,
  type ColorSchemeName,
  type DotColorPalette,
} from "@dot/mobile-shared";
import { STORAGE_NAMESPACE } from "../lib/env";

export type ThemePreference = "dark" | "light" | "system";

interface ThemeContextValue {
  preference: ThemePreference;
  scheme: ColorSchemeName;
  palette: DotColorPalette;
  spacing: typeof DOT_SPACING;
  radii: typeof DOT_RADII;
  typography: typeof DOT_TYPOGRAPHY;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_STORAGE_KEY = `${STORAGE_NAMESPACE}_theme_pref`;

export function DotThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  // Dark Ink is DOT's signature default visual language
  const [preference, setPreferenceState] = useState<ThemePreference>("dark");

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === "dark" || saved === "light" || saved === "system") {
          setPreferenceState(saved);
        }
      })
      .catch(() => undefined);
  }, []);

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    AsyncStorage.setItem(THEME_STORAGE_KEY, pref).catch(() => undefined);
  };

  const scheme: ColorSchemeName =
    preference === "system" ? (systemScheme === "light" ? "light" : "dark") : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      scheme,
      palette: DOT_PALETTES[scheme],
      spacing: DOT_SPACING,
      radii: DOT_RADII,
      typography: DOT_TYPOGRAPHY,
      setPreference,
    }),
    [preference, scheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useDotTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useDotTheme must be used inside DotThemeProvider");
  return ctx;
}
