import React, { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { fetchMobileNetwork } from "../../src/lib/api";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotEmptyState,
  DotInput,
  DotSkeletonBlock,
  DotText,
} from "../../src/components/ui/DotPrimitives";

type NetworkTab = "builders" | "ventures" | "communities";

export default function NetworkScreen() {
  const { user } = useDotAuth();
  const { palette, spacing, radii } = useDotTheme();
  const [tab, setTab] = useState<NetworkTab>("builders");
  const [search, setSearch] = useState("");

  const networkQuery = useQuery({
    queryKey: ["mobile-network", user?.id, search.trim()],
    queryFn: () => fetchMobileNetwork({ q: search.trim() || undefined }),
    enabled: Boolean(user),
  });

  const data = networkQuery.data?.data;

  return (
    <DotScreen
      refreshing={networkQuery.isRefetching}
      onRefresh={() => networkQuery.refetch()}
      fromCache={Boolean(networkQuery.data?.fromCache)}
    >
      <View style={{ gap: 6 }}>
        <DotText variant="eyebrow" tone="emerald">
          DISCOVERY & COLLABORATION
        </DotText>
        <DotText variant="h1">Network</DotText>
        <DotText variant="bodySmall" tone="secondary">
          Find cofounders, engineers, published ventures, and regional builder hubs across BUILD.
        </DotText>
      </View>

      <DotInput
        placeholder="Search builders, skills, sectors, or hubs..."
        value={search}
        onChangeText={setSearch}
        returnKeyType="search"
      />

      {/* Segmented switcher */}
      <View
        style={{
          flexDirection: "row",
          padding: 4,
          borderRadius: radii.pill,
          backgroundColor: palette.surfaceElevated,
          borderWidth: 1,
          borderColor: palette.border,
        }}
      >
        {(
          [
            { id: "builders", label: "Builders" },
            { id: "ventures", label: "Ventures" },
            { id: "communities", label: "Hubs" },
          ] as const
        ).map((item) => {
          const selected = tab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setTab(item.id);
              }}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: radii.pill,
                backgroundColor: selected ? palette.surface : "transparent",
                alignItems: "center",
              }}
            >
              <DotText variant="caption" weight="700" tone={selected ? "primary" : "muted"}>
                {item.label}
              </DotText>
            </Pressable>
          );
        })}
      </View>

      {/* Ping Integration Boundary Card */}
      <DotCard variant="surface" padding="md" style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="chatbubbles-outline" size={18} color={palette.emerald} />
            <DotText variant="h3">Messaging via PING by DOT</DotText>
          </View>
          <DotBadge
            label={data?.ping.linked ? "Linked" : "Separate app"}
            tone={data?.ping.linked ? "emerald" : "neutral"}
          />
        </View>
        <DotText variant="caption" tone="secondary">
          Direct messages and real-time rooms run on PING by DOT. BUILD launches PING conversations
          via deep links rather than duplicating chat inside BUILD.
        </DotText>
        {data?.ping.deepLinkUrl ? (
          <View style={{ alignSelf: "flex-start", marginTop: 2 }}>
            <DotButton
              label="Open PING"
              variant="secondary"
              size="sm"
              onPress={() => Linking.openURL(data.ping.deepLinkUrl!).catch(() => undefined)}
            />
          </View>
        ) : null}
      </DotCard>

      {networkQuery.isLoading && !data ? (
        <View style={{ gap: spacing.sm }}>
          <DotSkeletonBlock height={98} />
          <DotSkeletonBlock height={98} />
        </View>
      ) : tab === "builders" ? (
        <View style={{ gap: spacing.sm }}>
          {(data?.builders ?? []).length === 0 ? (
            <DotEmptyState
              title="No matching builders yet"
              description="Try clearing your filter or check back as more builders complete their public profiles in BUILD."
            />
          ) : (
            data!.builders.map((b) => (
              <DotCard key={b.id} variant="surface" padding="md" style={{ gap: 8 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <DotText variant="h3">{b.name}</DotText>
                      {b.verified ? (
                        <Ionicons name="checkmark-circle" size={16} color={palette.emerald} />
                      ) : null}
                    </View>
                    <DotText variant="caption" tone="muted">
                      {b.headline || b.industry || "Builder"}
                      {b.location ? ` · ${b.location}` : ""}
                    </DotText>
                  </View>
                  {b.availableForTeam ? <DotBadge label="Open to team" tone="emerald" /> : null}
                </View>

                {b.skills.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {b.skills.slice(0, 4).map((skill) => (
                      <DotBadge key={skill} label={skill} tone="neutral" />
                    ))}
                  </View>
                ) : null}
              </DotCard>
            ))
          )}
        </View>
      ) : tab === "ventures" ? (
        <View style={{ gap: spacing.sm }}>
          {(data?.ventures ?? []).length === 0 ? (
            <DotEmptyState
              title="No published ventures match"
              description="Published ventures appear here once reviewed and approved for discovery in BUILD."
            />
          ) : (
            data!.ventures.map((v) => (
              <DotCard key={v.id} variant="surface" padding="md" style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <DotText variant="h3" style={{ flex: 1 }}>
                    {v.name}
                  </DotText>
                  <DotBadge label={v.stage} tone="emerald" />
                </View>
                {v.tagline ? (
                  <DotText variant="bodySmall" tone="secondary">
                    {v.tagline}
                  </DotText>
                ) : null}
                <DotText variant="caption" tone="muted">
                  {v.sector}
                  {v.country ? ` · ${v.country}` : ""}
                </DotText>
              </DotCard>
            ))
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {(data?.communities ?? []).length === 0 ? (
            <DotEmptyState
              title="No public builder hubs found"
              description="Regional founder communities and university hubs will appear here."
            />
          ) : (
            data!.communities.map((c) => (
              <DotCard key={c.id} variant="surface" padding="md" style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <DotText variant="h3" style={{ flex: 1 }}>
                    {c.name}
                  </DotText>
                  {c.category ? <DotBadge label={c.category} tone="neutral" /> : null}
                </View>
                {c.description ? (
                  <DotText variant="bodySmall" tone="secondary" numberOfLines={2}>
                    {c.description}
                  </DotText>
                ) : null}
                <DotText variant="caption" tone="muted">
                  {[c.city, c.country].filter(Boolean).join(", ") || "Global hub"}
                </DotText>
              </DotCard>
            ))
          )}
        </View>
      )}
    </DotScreen>
  );
}
