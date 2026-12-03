import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import Svg, { Path } from "react-native-svg";
import { DOT_TOUCH_TARGET_MIN } from "@dot/mobile-shared";
import { useDotTheme } from "../../theme/ThemeProvider";

// ─────────────────────────────────────────────────────────────────────────────
// Typography
// ─────────────────────────────────────────────────────────────────────────────

export type DotTextVariant =
  | "display"
  | "h1"
  | "h2"
  | "h3"
  | "body"
  | "bodySmall"
  | "caption"
  | "eyebrow"
  | "metric";

interface DotTextProps extends TextProps {
  variant?: DotTextVariant;
  tone?: "primary" | "secondary" | "muted" | "emerald" | "gold" | "danger" | "hero" | "heroMuted";
  weight?: "400" | "500" | "600" | "700" | "800";
  mono?: boolean;
}

export function DotText({
  variant = "body",
  tone = "primary",
  weight,
  mono = false,
  style,
  ...rest
}: DotTextProps) {
  const { palette, typography } = useDotTheme();

  const colorMap: Record<NonNullable<DotTextProps["tone"]>, string> = {
    primary: palette.ink,
    secondary: palette.inkSecondary,
    muted: palette.inkMuted,
    emerald: palette.emerald,
    gold: palette.gold,
    danger: palette.danger,
    hero: palette.heroInkText,
    heroMuted: palette.heroInkMuted,
  };

  const defaultWeightMap: Record<DotTextVariant, TextStyle["fontWeight"]> = {
    display: "700",
    h1: "700",
    h2: "700",
    h3: "600",
    body: "400",
    bodySmall: "400",
    caption: "500",
    eyebrow: "700",
    metric: "700",
  };

  return (
    <Text
      maxFontSizeMultiplier={1.35}
      style={[
        typography[variant],
        {
          color: colorMap[tone],
          fontWeight: weight ?? defaultWeightMap[variant],
          textTransform: variant === "eyebrow" ? "uppercase" : undefined,
          fontVariant: mono || variant === "metric" ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
      {...rest}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Architectural Surface Card (Nested Radius Math)
// ─────────────────────────────────────────────────────────────────────────────

interface DotCardProps {
  children: React.ReactNode;
  variant?: "surface" | "elevated" | "hero" | "emerald" | "gold";
  padding?: "sm" | "md" | "lg";
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}

export function DotCard({
  children,
  variant = "surface",
  padding = "md",
  style,
  onPress,
}: DotCardProps) {
  const { palette, radii, spacing } = useDotTheme();

  const padMap = { sm: spacing.sm, md: spacing.md, lg: spacing.lg };
  const bgMap = {
    surface: palette.surface,
    elevated: palette.surfaceElevated,
    hero: palette.heroInk,
    emerald: palette.emeraldSoft,
    gold: palette.goldSoft,
  };
  const borderMap = {
    surface: palette.border,
    elevated: palette.border,
    hero: "rgba(60, 196, 138, 0.22)",
    emerald: palette.emeraldBorder,
    gold: palette.goldBorder,
  };

  const cardStyle: ViewStyle = {
    backgroundColor: bgMap[variant],
    borderColor: borderMap[variant],
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: variant === "hero" ? radii.hero : radii.outer,
    padding: padMap[padding],
  };

  if (onPress) {
    return (
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => undefined);
          onPress();
        }}
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }, style]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={[cardStyle, style]}>{children}</View>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Tactile Buttons
// ─────────────────────────────────────────────────────────────────────────────

interface DotButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "gold" | "ghost" | "danger";
  size?: "md" | "sm";
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function DotButton({
  label,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  style,
}: DotButtonProps) {
  const { palette, radii } = useDotTheme();

  const bgByVariant = {
    primary: palette.emerald,
    secondary: palette.surfaceElevated,
    gold: palette.gold,
    ghost: "transparent",
    danger: palette.dangerSoft,
  };
  const textByVariant = {
    primary: palette.emeraldOnFill,
    secondary: palette.ink,
    gold: palette.goldOnFill,
    ghost: palette.ink,
    danger: palette.danger,
  };
  const borderByVariant = {
    primary: "transparent",
    secondary: palette.borderStrong,
    gold: "transparent",
    ghost: palette.border,
    danger: "rgba(230, 92, 79, 0.32)",
  };

  const isDisabled = disabled || loading;

  return (
    <Pressable
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: size === "sm" ? DOT_TOUCH_TARGET_MIN : 52,
          paddingHorizontal: size === "sm" ? 14 : 20,
          borderRadius: radii.pill,
          backgroundColor: bgByVariant[variant],
          borderWidth: borderByVariant[variant] === "transparent" ? 0 : 1,
          borderColor: borderByVariant[variant],
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: isDisabled ? 0.5 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textByVariant[variant]} size="small" />
      ) : (
        <>
          {leftIcon}
          <Text
            maxFontSizeMultiplier={1.25}
            style={{
              color: textByVariant[variant],
              fontSize: size === "sm" ? 13.5 : 15,
              fontWeight: "700",
              letterSpacing: -0.1,
            }}
          >
            {label}
          </Text>
          {rightIcon}
        </>
      )}
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Inputs, Chips & Badges
// ─────────────────────────────────────────────────────────────────────────────

interface DotInputProps extends TextInputProps {
  label?: string;
  helper?: string;
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
}

export function DotInput({
  label,
  helper,
  error,
  containerStyle,
  style,
  ...rest
}: DotInputProps) {
  const { palette, radii } = useDotTheme();
  const [focused, setFocused] = React.useState(false);

  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <DotText variant="caption" tone="secondary" weight="600">
          {label}
        </DotText>
      ) : null}
      <TextInput
        placeholderTextColor={palette.inkMuted}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          {
            minHeight: 50,
            borderRadius: radii.md,
            paddingHorizontal: 14,
            paddingVertical: 12,
            backgroundColor: palette.surfaceElevated,
            borderWidth: 1.2,
            borderColor: error
              ? palette.danger
              : focused
                ? palette.emerald
                : palette.borderStrong,
            color: palette.ink,
            fontSize: 15,
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <DotText variant="caption" tone="danger">
          {error}
        </DotText>
      ) : helper ? (
        <DotText variant="caption" tone="muted">
          {helper}
        </DotText>
      ) : null}
    </View>
  );
}

export function DotChip({
  label,
  selected = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const { palette, radii } = useDotTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 38,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: radii.pill,
        backgroundColor: selected ? palette.emeraldSoft : palette.surfaceElevated,
        borderWidth: 1,
        borderColor: selected ? palette.emerald : palette.border,
        justifyContent: "center",
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <DotText
        variant="caption"
        weight="600"
        tone={selected ? "emerald" : "secondary"}
      >
        {label}
      </DotText>
    </Pressable>
  );
}

export function DotBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "emerald" | "gold" | "neutral" | "danger";
}) {
  const { palette, radii } = useDotTheme();
  const stylesByTone = {
    emerald: { bg: palette.emeraldSoft, border: palette.emeraldBorder, fg: "emerald" as const },
    gold: { bg: palette.goldSoft, border: palette.goldBorder, fg: "gold" as const },
    neutral: { bg: palette.surfaceElevated, border: palette.border, fg: "secondary" as const },
    danger: { bg: palette.dangerSoft, border: "rgba(230,92,79,0.28)", fg: "danger" as const },
  }[tone];

  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radii.pill,
        backgroundColor: stylesByTone.bg,
        borderWidth: 1,
        borderColor: stylesByTone.border,
      }}
    >
      <DotText variant="caption" weight="700" tone={stylesByTone.fg}>
        {label}
      </DotText>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Native Data Visualisation (Progress Bar & Sparkline)
// ─────────────────────────────────────────────────────────────────────────────

export function DotProgressBar({
  progress,
  tone = "emerald",
}: {
  progress: number;
  tone?: "emerald" | "gold";
}) {
  const { palette, radii } = useDotTheme();
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View
      style={{
        height: 6,
        borderRadius: radii.pill,
        backgroundColor: palette.surfaceMuted,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.round(clamped * 100)}%`,
          height: "100%",
          borderRadius: radii.pill,
          backgroundColor: tone === "gold" ? palette.gold : palette.emerald,
        }}
      />
    </View>
  );
}

export function DotSparkline({
  values,
  width = 110,
  height = 34,
  color = "#3CC48A",
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;

  const d = values
    .map((val, idx) => {
      const x = pad + (idx / (values.length - 1)) * (width - pad * 2);
      const y = height - pad - ((val - min) / span) * (height - pad * 2);
      return `${idx === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <Svg width={width} height={height}>
      <Path d={d} stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function DotSectionHeader({
  eyebrow,
  title,
  actionLabel,
  onAction,
}: {
  eyebrow?: string;
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        {eyebrow ? (
          <DotText variant="eyebrow" tone="emerald">
            {eyebrow}
          </DotText>
        ) : null}
        <DotText variant="h2">{title}</DotText>
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={{ paddingVertical: 4 }}
        >
          <DotText variant="bodySmall" tone="emerald" weight="600">
            {actionLabel}
          </DotText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function DotEmptyState({
  title,
  description,
  ctaLabel,
  onCta,
}: {
  title: string;
  description: string;
  ctaLabel?: string;
  onCta?: () => void;
}) {
  return (
    <DotCard variant="surface" padding="lg" style={{ gap: 10 }}>
      <DotText variant="h3">{title}</DotText>
      <DotText variant="bodySmall" tone="secondary">
        {description}
      </DotText>
      {ctaLabel && onCta ? (
        <View style={{ marginTop: 6, alignSelf: "flex-start" }}>
          <DotButton label={ctaLabel} onPress={onCta} size="sm" />
        </View>
      ) : null}
    </DotCard>
  );
}

export function DotSkeletonBlock({ height = 72 }: { height?: number }) {
  const { palette, radii } = useDotTheme();
  return (
    <View
      style={{
        height,
        borderRadius: radii.outer,
        backgroundColor: palette.surfaceElevated,
        opacity: 0.7,
      }}
    />
  );
}
