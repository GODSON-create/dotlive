import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { fetchMobileLearn } from "../../src/lib/api";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotBadge,
  DotCard,
  DotEmptyState,
  DotProgressBar,
  DotSectionHeader,
  DotSkeletonBlock,
  DotText,
} from "../../src/components/ui/DotPrimitives";

export default function LearnScreen() {
  const router = useRouter();
  const { user } = useDotAuth();
  const { palette, spacing } = useDotTheme();

  const learnQuery = useQuery({
    queryKey: ["mobile-learn", user?.id],
    queryFn: fetchMobileLearn,
    enabled: Boolean(user),
  });

  const data = learnQuery.data?.data;

  return (
    <DotScreen
      refreshing={learnQuery.isRefetching}
      onRefresh={() => learnQuery.refetch()}
      fromCache={Boolean(learnQuery.data?.fromCache)}
    >
      <View style={{ gap: 6 }}>
        <DotText variant="eyebrow" tone="emerald">
          BUILDER DEVELOPMENT
        </DotText>
        <DotText variant="h1">Learn</DotText>
        <DotText variant="bodySmall" tone="secondary">
          Practical venture creation playbooks, AI integration skills, and structured paths
          recommended for your current stage.
        </DotText>
      </View>

      {learnQuery.isLoading && !data ? (
        <View style={{ gap: spacing.sm }}>
          <DotSkeletonBlock height={150} />
          <DotSkeletonBlock height={100} />
        </View>
      ) : data ? (
        <>
          {/* Summary KPI strip */}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <DotCard variant="surface" padding="md" style={{ flex: 1, gap: 4 }}>
              <DotText variant="caption" tone="muted">
                Recommended for
              </DotText>
              <DotText variant="h3" tone="emerald">
                {data.recommendedStage} Stage
              </DotText>
            </DotCard>
            <DotCard variant="surface" padding="md" style={{ flex: 1, gap: 4 }}>
              <DotText variant="caption" tone="muted">
                Certificates earned
              </DotText>
              <DotText variant="h3" tone="gold" mono>
                {data.certificatesCount}
              </DotText>
            </DotCard>
          </View>

          {/* DOT BUILD 2027 Curriculum Track */}
          <DotCard
            variant="hero"
            padding="lg"
            onPress={() => router.push("/programme/dot-build-2027")}
            style={{ gap: 12 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <DotBadge label="Stated Value $10,000" tone="gold" />
              <Ionicons name="arrow-forward" size={18} color={palette.emerald} />
            </View>
            <DotText variant="h2" tone="hero">
              {data.dotBuildEducationTrack.title}
            </DotText>
            <DotText variant="bodySmall" tone="heroMuted">
              {data.dotBuildEducationTrack.summary}
            </DotText>
            <View style={{ gap: 6, marginTop: 4 }}>
              {data.dotBuildEducationTrack.modules.map((mod, index) => (
                <View key={mod} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <DotText variant="caption" tone="emerald" weight="700" mono>
                    0{index + 1}
                  </DotText>
                  <DotText variant="caption" tone="hero" style={{ flex: 1 }}>
                    {mod}
                  </DotText>
                </View>
              ))}
            </View>
          </DotCard>

          {/* Structured Programs */}
          <View style={{ gap: spacing.sm }}>
            <DotSectionHeader eyebrow="PATHS" title="Builder learning paths" />
            {data.programs.length === 0 ? (
              <DotEmptyState
                title="Learning paths syncing"
                description="Published builder tracks and interactive exercises appear here automatically as they are activated in BUILD."
              />
            ) : (
              data.programs.map((prog) => {
                const progress =
                  prog.modulesCount > 0 ? prog.completedModulesCount / prog.modulesCount : 0;
                return (
                  <DotCard key={prog.id} variant="surface" padding="md" style={{ gap: 10 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      <DotText variant="h3" style={{ flex: 1 }}>
                        {prog.name}
                      </DotText>
                      <DotBadge
                        label={prog.enrolled ? "Enrolled" : `${prog.estimatedMinutes}m`}
                        tone={prog.enrolled ? "emerald" : "neutral"}
                      />
                    </View>
                    {prog.description ? (
                      <DotText variant="bodySmall" tone="secondary">
                        {prog.description}
                      </DotText>
                    ) : null}
                    <View style={{ gap: 6 }}>
                      <DotProgressBar progress={progress} />
                      <DotText variant="caption" tone="muted">
                        {prog.completedModulesCount} of {prog.modulesCount} modules completed
                      </DotText>
                    </View>
                  </DotCard>
                );
              })
            )}
          </View>

          {/* Courses */}
          {data.courses.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <DotSectionHeader eyebrow="COURSES" title="Practical courses" />
              {data.courses.map((course) => (
                <DotCard key={course.id} variant="surface" padding="md" style={{ gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                    <DotText variant="h3" style={{ flex: 1 }}>
                      {course.title}
                    </DotText>
                    {course.category ? <DotBadge label={course.category} tone="neutral" /> : null}
                  </View>
                  {course.description ? (
                    <DotText variant="bodySmall" tone="secondary">
                      {course.description}
                    </DotText>
                  ) : null}
                </DotCard>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </DotScreen>
  );
}
