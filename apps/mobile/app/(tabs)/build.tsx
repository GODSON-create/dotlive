import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { fetchMobileVentures } from "../../src/lib/api";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotEmptyState,
  DotSectionHeader,
  DotSkeletonBlock,
  DotText,
} from "../../src/components/ui/DotPrimitives";

const BUILD_TRACKS = [
  {
    icon: "bulb-outline" as const,
    title: "Problem & Solution",
    detail: "Clarify target industry bottleneck, customer pain, and differentiation.",
  },
  {
    icon: "analytics-outline" as const,
    title: "Business Model",
    detail: "Revenue engine, pricing mechanics, distribution channels, and unit economics.",
  },
  {
    icon: "flag-outline" as const,
    title: "Milestones & Deliverables",
    detail: "Track shipping cadence, customer validation evidence, and traction updates.",
  },
  {
    icon: "people-circle-outline" as const,
    title: "Team & Collaborators",
    detail: "Invite cofounders, engineers, and operators with clear venture roles.",
  },
];

export default function BuildScreen() {
  const router = useRouter();
  const { user } = useDotAuth();
  const { palette, spacing, radii } = useDotTheme();

  const venturesQuery = useQuery({
    queryKey: ["mobile-ventures", user?.id],
    queryFn: fetchMobileVentures,
    enabled: Boolean(user),
  });

  const ventures = venturesQuery.data?.ventures ?? [];

  return (
    <DotScreen
      refreshing={venturesQuery.isRefetching}
      onRefresh={() => venturesQuery.refetch()}
      fromCache={Boolean(venturesQuery.data?.fromCache)}
    >
      <View style={{ gap: 6 }}>
        <DotText variant="eyebrow" tone="emerald">
          VENTURE WORKSPACE
        </DotText>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <DotText variant="h1">Build</DotText>
          <DotButton
            label="New venture"
            size="sm"
            onPress={() => router.push("/venture/new")}
            leftIcon={<Ionicons name="add" size={16} color={palette.emeraldOnFill} />}
          />
        </View>
        <DotText variant="bodySmall" tone="secondary">
          Create, structure, and manage your ventures directly on DOT. Every draft syncs with your
          canonical DOT venture record.
        </DotText>
      </View>

      {/* Active Ventures List */}
      <View style={{ gap: spacing.sm }}>
        <DotSectionHeader eyebrow="PORTFOLIO" title={`Your ventures (${ventures.length})`} />
        {venturesQuery.isLoading ? (
          <View style={{ gap: spacing.sm }}>
            <DotSkeletonBlock height={106} />
            <DotSkeletonBlock height={106} />
          </View>
        ) : ventures.length === 0 ? (
          <DotEmptyState
            title="No venture workspaces yet"
            description="Create a venture draft to map your industry problem, business model, milestones, and team."
            ctaLabel="Create your first venture"
            onCta={() => router.push("/venture/new")}
          />
        ) : (
          ventures.map((v) => (
            <DotCard
              key={v.id}
              variant="surface"
              padding="md"
              onPress={() => router.push(`/venture/${v.id}` as never)}
              style={{ gap: 10 }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <DotText variant="h3">{v.name}</DotText>
                  <DotText variant="caption" tone="muted">
                    {v.sector} · {v.stage}
                    {v.country ? ` · ${v.country}` : ""}
                  </DotText>
                </View>
                <DotBadge
                  label={v.lifecycleStatus.replace("_", " ")}
                  tone={v.lifecycleStatus === "published" ? "emerald" : "gold"}
                />
              </View>

              {v.tagline ? (
                <DotText variant="bodySmall" tone="secondary">
                  {v.tagline}
                </DotText>
              ) : null}

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: 8,
                  borderTopWidth: 1,
                  borderTopColor: palette.border,
                }}
              >
                <DotText variant="caption" tone="emerald" weight="700">
                  Role: {v.myRole.replace("_", " ")}
                </DotText>
                <DotButton
                  label="Ask GRIOT"
                  variant="ghost"
                  size="sm"
                  onPress={() =>
                    router.push({
                      pathname: "/griot",
                      params: {
                        prompt: `Review the ${v.stage} roadmap and business model for ${v.name} in ${v.sector}`,
                      },
                    } as never)
                  }
                />
              </View>
            </DotCard>
          ))
        )}
      </View>

      {/* Venture Execution Pillars */}
      <View style={{ gap: spacing.sm }}>
        <DotSectionHeader eyebrow="EXECUTION PLAYBOOK" title="Venture operating modules" />
        <View style={{ gap: spacing.sm }}>
          {BUILD_TRACKS.map((track) => (
            <DotCard
              key={track.title}
              variant="surface"
              padding="md"
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radii.heroInner,
                  backgroundColor: palette.surfaceElevated,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={track.icon} size={20} color={palette.emerald} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <DotText variant="h3">{track.title}</DotText>
                <DotText variant="caption" tone="secondary">
                  {track.detail}
                </DotText>
              </View>
            </DotCard>
          ))}
        </View>
      </View>

      {/* DOT BUILD 2027 Programme Module */}
      <DotCard
        variant="gold"
        padding="lg"
        onPress={() => router.push("/programme/dot-build-2027")}
        style={{ gap: 8 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <DotBadge label="Programme Module" tone="gold" />
          <Ionicons name="arrow-forward" size={18} color={palette.gold} />
        </View>
        <DotText variant="h2">DOT BUILD 2027</DotText>
        <DotText variant="bodySmall" tone="secondary">
          90-day cohort for 10,000 builders with $100,000 in stated development package value. View
          your admission status, milestones, and entitlements.
        </DotText>
      </DotCard>
    </DotScreen>
  );
}
