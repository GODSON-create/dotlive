import React from "react";
import { Linking, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { fetchMobileHome } from "../../src/lib/api";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotProgressBar,
  DotSectionHeader,
  DotText,
} from "../../src/components/ui/DotPrimitives";

const PACKAGE_ITEMS = [
  {
    code: "A",
    title: "DOT BUILD Education",
    category: "Guaranteed",
    valuation: "$10,000 stated value",
    note: "Full 90-day venture building, AI automation & commercialisation curriculum.",
  },
  {
    code: "B",
    title: "GRIOT AI Premium (3 months)",
    category: "Guaranteed",
    valuation: "Pending Internal Valuation",
    note: "AI-assisted research, business planning, and product development support.",
  },
  {
    code: "C",
    title: "Google AI Pro (3 months)",
    category: "Guaranteed",
    valuation: "Pending Internal Valuation",
    note: "Individual Google AI Pro subscription access for eligible admitted builders.",
  },
  {
    code: "D",
    title: "Industry Expertise",
    category: "Guaranteed",
    valuation: "Pending Internal Valuation",
    note: "Specialist sector feedback and expert-led sessions.",
  },
  {
    code: "E",
    title: "Venture Development & Infrastructure",
    category: "Conditional",
    valuation: "Pending Internal Valuation",
    note: "Milestone-gated execution support as venture teams advance.",
  },
  {
    code: "F",
    title: "Network, Demo & Investor Access",
    category: "Opportunity-Based",
    valuation: "Pending Internal Valuation",
    note: "Selected showcases, ecosystem partners, and selective seed consideration.",
  },
];

export default function DotBuildProgrammeScreen() {
  const router = useRouter();
  const { user } = useDotAuth();
  const { palette, spacing, radii } = useDotTheme();

  const homeQuery = useQuery({
    queryKey: ["mobile-home", user?.id],
    queryFn: fetchMobileHome,
    enabled: Boolean(user),
  });

  const dotBuild = homeQuery.data?.data.dotBuild;
  const deliverableRatio =
    dotBuild && dotBuild.deliverablesTotal > 0
      ? dotBuild.deliverablesCompleted / dotBuild.deliverablesTotal
      : 0;

  return (
    <DotScreen edges={["top", "bottom"]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={{
            width: 40,
            height: 40,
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
        <DotBadge label="Programme Module" tone="gold" />
      </View>

      <DotCard variant="hero" padding="lg" style={{ gap: 12 }}>
        <DotText variant="eyebrow" tone="gold">
          DOT BUILD 2027 · 10,000 BUILDERS · 90 DAYS
        </DotText>
        <DotText variant="h1" tone="hero">
          $100,000 Stated Builder Development Value
        </DotText>
        <DotText variant="bodySmall" tone="heroMuted">
          This is the stated value of development resources provided to admitted builders — NOT a
          participation fee. DOT BUILD 2027 is an optional cohort inside BUILD; you can build in
          BUILD without enrolling.
        </DotText>

        <View
          style={{
            padding: 12,
            borderRadius: radii.heroInner,
            backgroundColor: "rgba(255,255,255,0.05)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.09)",
            gap: 6,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <DotText variant="caption" tone="heroMuted">
              Your Programme Status
            </DotText>
            <DotText variant="caption" tone="emerald" weight="700">
              {dotBuild?.enrolled
                ? "Admitted / Enrolled"
                : dotBuild?.applicationStatus
                  ? dotBuild.applicationStatus.replace("_", " ")
                  : "Not enrolled yet"}
            </DotText>
          </View>
          {dotBuild?.enrolled ? (
            <>
              <DotProgressBar progress={deliverableRatio} tone="gold" />
              <DotText variant="caption" tone="heroMuted">
                Deliverables: {dotBuild.deliverablesCompleted}/{dotBuild.deliverablesTotal} ·
                Benefits active: {dotBuild.entitlementsActive}/{dotBuild.entitlementsTotal}
              </DotText>
            </>
          ) : null}
        </View>
      </DotCard>

      {/* Two Entry Routes */}
      <View style={{ gap: spacing.sm }}>
        <DotSectionHeader eyebrow="ENTRY ROUTES" title="Two ways to apply" />
        <DotCard variant="surface" padding="md" style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <DotText variant="h3">Route A · Existing Venture Teams</DotText>
            <DotBadge label="$200 / ₦300k on invite" tone="gold" />
          </View>
          <DotText variant="bodySmall" tone="secondary">
            For teams entering with an existing venture. Administrative application fee applies
            only once invited to apply and is excluded from the $100,000 package valuation.
          </DotText>
        </DotCard>
        <DotCard variant="surface" padding="md" style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <DotText variant="h3">Route B · Individual Builders</DotText>
            <DotBadge label="Free matching pool" tone="emerald" />
          </View>
          <DotText variant="bodySmall" tone="secondary">
            For engineers, designers, and operators joining the mutual-consent contributor matching
            pool. Matching does not grant automatic founder status or equity.
          </DotText>
        </DotCard>
      </View>

      {/* Package Breakdown */}
      <View style={{ gap: spacing.sm }}>
        <DotSectionHeader eyebrow="DEVELOPMENT PACKAGE" title="Package components" />
        {PACKAGE_ITEMS.map((item) => (
          <DotCard key={item.code} variant="surface" padding="md" style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
              <DotText variant="h3" style={{ flex: 1 }}>
                {item.code}. {item.title}
              </DotText>
              <DotBadge
                label={item.category}
                tone={item.category === "Guaranteed" ? "emerald" : "neutral"}
              />
            </View>
            <DotText variant="caption" tone="gold" weight="700">
              {item.valuation}
            </DotText>
            <DotText variant="caption" tone="secondary">
              {item.note}
            </DotText>
          </DotCard>
        ))}
      </View>

      <DotButton
        label="Open full programme portal on dotlive.cv"
        variant="secondary"
        onPress={() => Linking.openURL("https://www.dotlive.cv/scholarship").catch(() => undefined)}
        rightIcon={<Ionicons name="open-outline" size={16} color={palette.ink} />}
      />
    </DotScreen>
  );
}
