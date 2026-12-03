import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { fetchMobileHome } from "../../src/lib/api";
import { DotScreen } from "../../src/components/ui/DotScreen";
import { DotLogoMark } from "../../src/components/ui/DotLogoMark";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotEmptyState,
  DotSectionHeader,
  DotSkeletonBlock,
  DotSparkline,
  DotText,
} from "../../src/components/ui/DotPrimitives";

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatRoleLabel(role: string | null | undefined): string {
  if (!role) return "Builder";
  return role
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function HomeCommandCentreScreen() {
  const router = useRouter();
  const { user, bootstrap } = useDotAuth();
  const { palette, spacing, radii } = useDotTheme();

  const homeQuery = useQuery({
    queryKey: ["mobile-home", user?.id],
    queryFn: fetchMobileHome,
    enabled: Boolean(user),
  });

  const data = homeQuery.data?.data;
  const fromCache = Boolean(homeQuery.data?.fromCache);
  const firstName =
    (data?.profile.name || bootstrap?.profile.name || "Builder").trim().split(/\s+/)[0];
  const activeRole = formatRoleLabel(data?.activeRole ?? bootstrap?.activeRole);

  return (
    <DotScreen
      refreshing={homeQuery.isRefetching}
      onRefresh={() => homeQuery.refetch()}
      fromCache={fromCache}
    >
      {/* Top command header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
          <DotLogoMark size={34} />
          <View style={{ flex: 1 }}>
            <DotText variant="caption" tone="muted">
              {getTimeGreeting()} · {activeRole}
            </DotText>
            <DotText variant="h2" numberOfLines={1}>
              {firstName}
            </DotText>
          </View>
        </View>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
            router.push("/griot");
          }}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 14,
            height: 40,
            borderRadius: radii.pill,
            backgroundColor: palette.emeraldSoft,
            borderWidth: 1,
            borderColor: palette.emeraldBorder,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Ionicons name="sparkles" size={15} color={palette.emerald} />
          <DotText variant="caption" tone="emerald" weight="700">
            GRIOT
          </DotText>
        </Pressable>
      </View>

      {homeQuery.isLoading && !data ? (
        <View style={{ gap: spacing.md }}>
          <DotSkeletonBlock height={188} />
          <DotSkeletonBlock height={96} />
          <DotSkeletonBlock height={116} />
        </View>
      ) : homeQuery.isError && !data ? (
        <DotEmptyState
          title="Unable to sync your command centre"
          description={
            homeQuery.error instanceof Error
              ? homeQuery.error.message
              : "Check your connection and pull to refresh."
          }
          ctaLabel="Retry"
          onCta={() => homeQuery.refetch()}
        />
      ) : data ? (
        <>
          {/* Signature Dark-Ink Builder Command Hero */}
          <DotCard variant="hero" padding="lg" style={{ gap: spacing.md }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ gap: 2 }}>
                <DotText variant="eyebrow" tone="emerald">
                  BUILDER COMMAND CENTRE
                </DotText>
                <DotText variant="h2" tone="hero">
                  {data.ventures[0]?.name || "Ready to build"}
                </DotText>
              </View>
              <DotBadge label={data.readiness.stage} tone="gold" />
            </View>

            {/* Real telemetry strip (never fabricated) */}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View
                style={{
                  flex: 1,
                  padding: 12,
                  borderRadius: radii.heroInner,
                  backgroundColor: "rgba(255,255,255,0.04)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                  gap: 4,
                }}
              >
                <DotText variant="caption" tone="heroMuted">
                  Active Ventures
                </DotText>
                <DotText variant="metric" tone="hero" mono>
                  {data.ventures.length}
                </DotText>
              </View>

              <View
                style={{
                  flex: 1.35,
                  padding: 12,
                  borderRadius: radii.heroInner,
                  backgroundColor: "rgba(255,255,255,0.04)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ gap: 4 }}>
                  <DotText variant="caption" tone="heroMuted">
                    AVA Readiness
                  </DotText>
                  <DotText variant="metric" tone="emerald" mono>
                    {data.readiness.score !== null ? `${data.readiness.score}` : "—"}
                  </DotText>
                </View>
                {data.readiness.trend.length >= 2 ? (
                  <DotSparkline values={data.readiness.trend} width={76} height={30} />
                ) : (
                  <DotText variant="caption" tone="heroMuted">
                    {data.readiness.assessmentsCount > 0 ? "Baseline set" : "Not rated"}
                  </DotText>
                )}
              </View>
            </View>

            {/* Quick actions */}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <DotButton
                label="New venture"
                size="sm"
                onPress={() => router.push("/venture/new")}
                leftIcon={<Ionicons name="add" size={16} color={palette.emeraldOnFill} />}
                style={{ flex: 1 }}
              />
              <DotButton
                label="DOT BUILD 2027"
                variant="secondary"
                size="sm"
                onPress={() => router.push("/programme/dot-build-2027")}
                style={{ flex: 1 }}
              />
            </View>
          </DotCard>

          {/* Priority Next Actions */}
          {data.nextActions.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <DotSectionHeader eyebrow="FOCUS" title="Recommended next steps" />
              {data.nextActions.map((item) => (
                <DotCard
                  key={item.id}
                  variant="surface"
                  padding="md"
                  onPress={() => router.push(item.targetRoute as never)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: radii.heroInner,
                      backgroundColor:
                        item.priority === "high" ? palette.emeraldSoft : palette.surfaceElevated,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name={
                        item.category === "venture"
                          ? "rocket-outline"
                          : item.category === "programme"
                            ? "trophy-outline"
                            : item.category === "network"
                              ? "people-outline"
                              : "person-outline"
                      }
                      size={19}
                      color={item.priority === "high" ? palette.emerald : palette.inkSecondary}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <DotText variant="h3">{item.title}</DotText>
                    <DotText variant="caption" tone="secondary">
                      {item.subtitle}
                    </DotText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={palette.inkMuted} />
                </DotCard>
              ))}
            </View>
          ) : null}

          {/* Current Ventures */}
          <View style={{ gap: spacing.sm }}>
            <DotSectionHeader
              eyebrow="BUILD"
              title="Your ventures"
              actionLabel={data.ventures.length > 0 ? "View all" : "Create"}
              onAction={() =>
                router.push(data.ventures.length > 0 ? "/(tabs)/build" : "/venture/new")
              }
            />
            {data.ventures.length === 0 ? (
              <DotEmptyState
                title="Start your first venture"
                description="Document your industry problem, business model, and stage in DOT Build — no programme enrollment required."
                ctaLabel="Create venture draft"
                onCta={() => router.push("/venture/new")}
              />
            ) : (
              data.ventures.slice(0, 3).map((venture) => (
                <DotCard
                  key={venture.id}
                  variant="surface"
                  padding="md"
                  onPress={() => router.push(`/venture/${venture.id}` as never)}
                  style={{ gap: 8 }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <DotText variant="h3" style={{ flex: 1 }} numberOfLines={1}>
                      {venture.name}
                    </DotText>
                    <DotBadge
                      label={venture.lifecycleStatus.replace("_", " ")}
                      tone={venture.lifecycleStatus === "published" ? "emerald" : "gold"}
                    />
                  </View>
                  {venture.tagline ? (
                    <DotText variant="bodySmall" tone="secondary" numberOfLines={2}>
                      {venture.tagline}
                    </DotText>
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <DotText variant="caption" tone="muted">
                      {venture.sector}
                    </DotText>
                    <DotText variant="caption" tone="muted">
                      · {venture.stage}
                    </DotText>
                    <DotText variant="caption" tone="emerald">
                      · {venture.myRole}
                    </DotText>
                  </View>
                </DotCard>
              ))
            )}
          </View>

          {/* Contextual GRIOT Companion */}
          <View style={{ gap: spacing.sm }}>
            <DotSectionHeader
              eyebrow="INTELLIGENT COMPANION"
              title="GRIOT assistance"
              actionLabel="Open GRIOT"
              onAction={() => router.push("/griot")}
            />
            <DotCard variant="emerald" padding="md" style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name="sparkles" size={17} color={palette.emerald} />
                  <DotText variant="h3">Context-aware prompts</DotText>
                </View>
                <DotBadge
                  label={data.griot.statusLabel}
                  tone={data.griot.configured ? "emerald" : "neutral"}
                />
              </View>
              <View style={{ gap: 8 }}>
                {data.griot.suggestedPrompts.slice(0, 2).map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() =>
                      router.push({ pathname: "/griot", params: { prompt } } as never)
                    }
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderRadius: radii.inner,
                      backgroundColor: palette.surface,
                      borderWidth: 1,
                      borderColor: palette.border,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <DotText variant="bodySmall" style={{ flex: 1 }}>
                      {prompt}
                    </DotText>
                    <Ionicons name="arrow-forward" size={16} color={palette.emerald} />
                  </Pressable>
                ))}
              </View>
            </DotCard>
          </View>

          {/* Opportunities & Programmes */}
          <View style={{ gap: spacing.sm }}>
            <DotSectionHeader eyebrow="OPPORTUNITIES" title="Programmes & sessions" />
            {data.opportunities.map((opp) => (
              <DotCard
                key={opp.id}
                variant={opp.kind === "programme" ? "gold" : "surface"}
                padding="md"
                onPress={() => router.push(opp.targetRoute as never)}
                style={{ gap: 6 }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <DotBadge
                    label={opp.badge}
                    tone={opp.kind === "programme" ? "gold" : "emerald"}
                  />
                  {opp.dateLabel ? (
                    <DotText variant="caption" tone="muted">
                      {opp.dateLabel}
                    </DotText>
                  ) : null}
                </View>
                <DotText variant="h3">{opp.title}</DotText>
                <DotText variant="bodySmall" tone="secondary">
                  {opp.subtitle}
                </DotText>
              </DotCard>
            ))}
          </View>
        </>
      ) : null}
    </DotScreen>
  );
}
