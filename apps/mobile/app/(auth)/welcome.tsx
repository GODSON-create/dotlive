import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { DotLogoMark } from "../../src/components/ui/DotLogoMark";
import { DotBadge, DotButton, DotCard, DotText } from "../../src/components/ui/DotPrimitives";

const PILLARS = [
  {
    id: "build",
    icon: "construct-outline" as const,
    eyebrow: "Venture Operating System",
    title: "Turn ideas into structured, investable ventures",
    description:
      "Define your problem, model, milestones, and team in one dedicated mobile workspace — ready for review and capital.",
  },
  {
    id: "network",
    icon: "people-outline" as const,
    eyebrow: "Builder Network",
    title: "Find cofounders, engineers, and industry mentors",
    description:
      "Discover verified builders by skill and sector, match with teams by mutual consent, and coordinate cleanly via PING by DOT.",
  },
  {
    id: "grow",
    icon: "sparkles-outline" as const,
    eyebrow: "Learn · Programmes · GRIOT",
    title: "Daily builder guidance, learning paths & cohorts",
    description:
      "Grow whether you are building independently or joining cohorts like DOT BUILD 2027 — with contextual GRIOT assistance.",
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const { palette, spacing, radii } = useDotTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const current = PILLARS[activeIndex];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.canvas }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: spacing.xl,
          justifyContent: "space-between",
          gap: spacing.xl,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top brand bar */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <DotLogoMark size={34} />
            <View>
              <DotText variant="h3" weight="800" style={{ letterSpacing: 0.5 }}>
                BUILD
              </DotText>
              <DotText variant="caption" tone="muted">
                by DOT · Venture Execution App
              </DotText>
            </View>
          </View>
          <DotBadge label="Native Mobile" tone="emerald" />
        </View>

        {/* Hero statement */}
        <View style={{ gap: spacing.md }}>
          <DotText variant="eyebrow" tone="gold">
            CREATE · COLLABORATE · LAUNCH · GROW
          </DotText>
          <DotText variant="display">
            Your daily workspace for building real ventures.
          </DotText>
          <DotText variant="body" tone="secondary">
            Designed for founders, engineers, operators, and emerging builders — get value from day
            one whether you are launching solo, joining a team, or entering a cohort.
          </DotText>

          {/* Interactive 3-pillar card */}
          <DotCard variant="hero" padding="lg" style={{ gap: 14, marginTop: spacing.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radii.heroInner,
                  backgroundColor: "rgba(60, 196, 138, 0.16)",
                  borderWidth: 1,
                  borderColor: "rgba(60, 196, 138, 0.34)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={current.icon} size={20} color={palette.emerald} />
              </View>
              <DotText variant="eyebrow" tone="emerald">
                {current.eyebrow}
              </DotText>
            </View>

            <DotText variant="h2" tone="hero">
              {current.title}
            </DotText>
            <DotText variant="bodySmall" tone="heroMuted">
              {current.description}
            </DotText>

            {/* Pillar selector pills */}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
              {PILLARS.map((pillar, idx) => {
                const selected = idx === activeIndex;
                return (
                  <Pressable
                    key={pillar.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setActiveIndex(idx);
                    }}
                    style={{
                      flex: 1,
                      height: 34,
                      borderRadius: radii.pill,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: selected
                        ? "rgba(60, 196, 138, 0.22)"
                        : "rgba(255, 255, 255, 0.06)",
                      borderWidth: 1,
                      borderColor: selected
                        ? "rgba(60, 196, 138, 0.55)"
                        : "rgba(255, 255, 255, 0.09)",
                    }}
                  >
                    <DotText
                      variant="caption"
                      weight="700"
                      tone={selected ? "emerald" : "heroMuted"}
                    >
                      {idx === 0 ? "Build" : idx === 1 ? "Network" : "Grow"}
                    </DotText>
                  </Pressable>
                );
              })}
            </View>
          </DotCard>
        </View>

        {/* Bottom action stack */}
        <View style={{ gap: spacing.sm }}>
          <DotButton
            label="Create BUILD Account"
            onPress={() => router.push("/(auth)/sign-up")}
            rightIcon={<Ionicons name="arrow-forward" size={18} color={palette.emeraldOnFill} />}
          />
          <DotButton
            label="Sign in to BUILD"
            variant="secondary"
            onPress={() => router.push("/(auth)/sign-in")}
          />
          <DotText
            variant="caption"
            tone="muted"
            style={{ textAlign: "center", marginTop: 4 }}
          >
            BUILD by DOT · Unified DOT ecosystem identity across mobile &amp; web
          </DotText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
