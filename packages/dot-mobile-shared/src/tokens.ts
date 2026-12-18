/**
 * Canonical DOT Mobile Design System Tokens.
 *
 * Translated directly from DOT's OKLCH web design system (`src/styles.css`)
 * into high-precision sRGB hex/rgba values for React Native (Android & iOS).
 * Dark Ink is the default visual language with full Architectural Alabaster
 * Light Mode parity (WCAG AA >= 4.5:1 text contrast).
 */

export type ColorSchemeName = "dark" | "light";

export interface DotColorPalette {
  scheme: ColorSchemeName;
  canvas: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  heroInk: string;
  heroInkText: string;
  heroInkMuted: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  emerald: string;
  emeraldPressed: string;
  emeraldOnFill: string;
  emeraldSoft: string;
  emeraldBorder: string;
  gold: string;
  goldOnFill: string;
  goldSoft: string;
  goldBorder: string;
  danger: string;
  dangerSoft: string;
  border: string;
  borderStrong: string;
  overlay: string;
  tabBarBg: string;
  tabBarBorder: string;
}

export const DOT_DARK_PALETTE: DotColorPalette = {
  scheme: "dark",
  canvas: "#07120E",
  surface: "#0D1C16",
  surfaceElevated: "#13261F",
  surfaceMuted: "#193027",
  heroInk: "#0A1913",
  heroInkText: "#F5F9F7",
  heroInkMuted: "#9AB0A6",
  ink: "#F3F7F5",
  inkSecondary: "#A7B8B0",
  inkMuted: "#748A80",
  emerald: "#3CC48A",
  emeraldPressed: "#2FAF78",
  emeraldOnFill: "#06150F",
  emeraldSoft: "rgba(60, 196, 138, 0.14)",
  emeraldBorder: "rgba(60, 196, 138, 0.30)",
  gold: "#DFB35C",
  goldOnFill: "#141008",
  goldSoft: "rgba(223, 179, 92, 0.14)",
  goldBorder: "rgba(223, 179, 92, 0.30)",
  danger: "#E65C4F",
  dangerSoft: "rgba(230, 92, 79, 0.14)",
  border: "rgba(243, 247, 245, 0.10)",
  borderStrong: "rgba(243, 247, 245, 0.18)",
  overlay: "rgba(3, 10, 7, 0.78)",
  tabBarBg: "#0A1712",
  tabBarBorder: "rgba(243, 247, 245, 0.09)",
};

export const DOT_LIGHT_PALETTE: DotColorPalette = {
  scheme: "light",
  canvas: "#F5F7F6",
  surface: "#FFFFFF",
  surfaceElevated: "#EDF2EF",
  surfaceMuted: "#E3EBE6",
  heroInk: "#0A1913",
  heroInkText: "#F5F9F7",
  heroInkMuted: "#9AB0A6",
  ink: "#111E19",
  inkSecondary: "#4E625A",
  inkMuted: "#6D8078",
  emerald: "#1B7A54",
  emeraldPressed: "#146343",
  emeraldOnFill: "#FAFCFB",
  emeraldSoft: "rgba(27, 122, 84, 0.10)",
  emeraldBorder: "rgba(27, 122, 84, 0.24)",
  gold: "#9A7222",
  goldOnFill: "#FFFFFF",
  goldSoft: "rgba(154, 114, 34, 0.10)",
  goldBorder: "rgba(154, 114, 34, 0.26)",
  danger: "#C8372D",
  dangerSoft: "rgba(200, 55, 45, 0.10)",
  border: "rgba(17, 30, 25, 0.10)",
  borderStrong: "rgba(17, 30, 25, 0.18)",
  overlay: "rgba(10, 25, 19, 0.56)",
  tabBarBg: "#FFFFFF",
  tabBarBorder: "rgba(17, 30, 25, 0.09)",
};

export const DOT_PALETTES: Record<ColorSchemeName, DotColorPalette> = {
  dark: DOT_DARK_PALETTE,
  light: DOT_LIGHT_PALETTE,
};

/** 4pt spatial rhythm */
export const DOT_SPACING = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

/** Nested Corner-Radius Mathematics (inner = outer - padding) */
export const DOT_RADII = {
  xs: 6,
  inner: 8, // 20 - 12
  heroInner: 12, // 24 - 12
  md: 14,
  outer: 20,
  hero: 24,
  pill: 999,
} as const;

export const DOT_TYPOGRAPHY = {
  display: { fontSize: 30, lineHeight: 36, letterSpacing: -0.7 },
  h1: { fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  h2: { fontSize: 19, lineHeight: 25, letterSpacing: -0.3 },
  h3: { fontSize: 16, lineHeight: 22, letterSpacing: -0.15 },
  body: { fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  bodySmall: { fontSize: 13.5, lineHeight: 19, letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  eyebrow: { fontSize: 11, lineHeight: 14, letterSpacing: 1.1 },
  metric: { fontSize: 28, lineHeight: 32, letterSpacing: -0.8 },
} as const;

export const DOT_TOUCH_TARGET_MIN = 44;
