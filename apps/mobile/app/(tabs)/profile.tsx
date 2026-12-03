import React, { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { MOBILE_SKILLS_CATALOG, type MobileAppRole } from "@dot/mobile-shared";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme, type ThemePreference } from "../../src/theme/ThemeProvider";
import { fetchMobileProfile, updateMobileProfile } from "../../src/lib/api";
import { MOBILE_ENV } from "../../src/lib/env";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotChip,
  DotInput,
  DotSectionHeader,
  DotSkeletonBlock,
  DotText,
} from "../../src/components/ui/DotPrimitives";

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, signOut, refreshBootstrap } = useDotAuth();
  const { palette, spacing, radii, preference, setPreference } = useDotTheme();

  const profileQuery = useQuery({
    queryKey: ["mobile-profile", user?.id],
    queryFn: fetchMobileProfile,
    enabled: Boolean(user),
  });

  const data = profileQuery.data?.data;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: updateMobileProfile,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["mobile-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["mobile-home"] }),
        refreshBootstrap(),
      ]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setEditing(false);
    },
    onError: (err) => {
      Alert.alert("Update failed", err instanceof Error ? err.message : "Could not save profile.");
    },
  });

  function startEditing() {
    if (!data) return;
    setName(data.profile.name ?? "");
    setBio(data.profile.bio ?? "");
    setLocation(data.profile.location ?? "");
    setSkills(data.profile.skills ?? []);
    setEditing(true);
  }

  function toggleSkill(skill: string) {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill].slice(0, 10),
    );
  }

  async function handleEnableNotifications() {
    try {
      const existing = await Notifications.getPermissionsAsync();
      let status = existing.status;
      if (status !== "granted") {
        const asked = await Notifications.requestPermissionsAsync();
        status = asked.status;
      }
      setNotifStatus(
        status === "granted"
          ? "Device notifications enabled. Server push delivery activates once FCM/APNs credentials are configured."
          : "Permission declined. Enable notifications in system settings.",
      );
    } catch {
      setNotifStatus("Notification permissions require a physical device or supported emulator.");
    }
  }

  async function handleSwitchRole(role: MobileAppRole) {
    Haptics.selectionAsync().catch(() => undefined);
    saveMutation.mutate({ activeRole: role });
  }

  async function handleSignOut() {
    Alert.alert("Sign out of DOT?", "Your local cached data will be cleared on this device.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(auth)/welcome");
        },
      },
    ]);
  }

  return (
    <DotScreen
      refreshing={profileQuery.isRefetching}
      onRefresh={() => profileQuery.refetch()}
      fromCache={Boolean(profileQuery.data?.fromCache)}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View>
          <DotText variant="eyebrow" tone="emerald">
            UNIFIED IDENTITY
          </DotText>
          <DotText variant="h1">Profile</DotText>
        </View>
        {data && !editing ? (
          <DotButton label="Edit" variant="secondary" size="sm" onPress={startEditing} />
        ) : null}
      </View>

      {profileQuery.isLoading && !data ? (
        <View style={{ gap: spacing.sm }}>
          <DotSkeletonBlock height={150} />
          <DotSkeletonBlock height={110} />
        </View>
      ) : data ? (
        <>
          {/* Identity Hero */}
          <DotCard variant="hero" padding="lg" style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: radii.pill,
                  backgroundColor: "rgba(60, 196, 138, 0.18)",
                  borderWidth: 1.5,
                  borderColor: "rgba(60, 196, 138, 0.45)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <DotText variant="h1" tone="emerald">
                  {(data.profile.name || "D").trim().charAt(0).toUpperCase()}
                </DotText>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <DotText variant="h2" tone="hero" numberOfLines={1}>
                    {data.profile.name || "DOT Builder"}
                  </DotText>
                  {data.profile.verified ? (
                    <Ionicons name="checkmark-circle" size={18} color={palette.emerald} />
                  ) : null}
                </View>
                <DotText variant="caption" tone="emerald" mono>
                  {data.profile.dotId}
                  {data.profile.username ? ` · @${data.profile.username}` : ""}
                </DotText>
                <DotText variant="caption" tone="heroMuted">
                  {[data.profile.industry, data.profile.location].filter(Boolean).join(" · ") ||
                    data.profile.email}
                </DotText>
              </View>
            </View>

            {data.profile.bio ? (
              <DotText variant="bodySmall" tone="heroMuted">
                {data.profile.bio}
              </DotText>
            ) : null}

            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <DotText variant="caption" tone="heroMuted">
                  Ventures
                </DotText>
                <DotText variant="h2" tone="hero" mono>
                  {data.ventures.length}
                </DotText>
              </View>
              <View style={{ flex: 1 }}>
                <DotText variant="caption" tone="heroMuted">
                  Hubs
                </DotText>
                <DotText variant="h2" tone="hero" mono>
                  {data.communitiesCount}
                </DotText>
              </View>
              <View style={{ flex: 1 }}>
                <DotText variant="caption" tone="heroMuted">
                  Certificates
                </DotText>
                <DotText variant="h2" tone="gold" mono>
                  {data.certificatesCount}
                </DotText>
              </View>
            </View>
          </DotCard>

          {editing ? (
            <DotCard variant="surface" padding="lg" style={{ gap: spacing.md }}>
              <DotText variant="h3">Update builder profile</DotText>
              <DotInput label="Full name" value={name} onChangeText={setName} />
              <DotInput
                label="Location"
                placeholder="e.g. Lagos, Nigeria"
                value={location}
                onChangeText={setLocation}
              />
              <DotInput
                label="Bio"
                placeholder="What are you building or looking to collaborate on?"
                multiline
                numberOfLines={3}
                value={bio}
                onChangeText={setBio}
                style={{ minHeight: 84, textAlignVertical: "top" }}
              />
              <View style={{ gap: 8 }}>
                <DotText variant="caption" tone="secondary" weight="700">
                  SKILLS
                </DotText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {MOBILE_SKILLS_CATALOG.map((skill) => (
                    <DotChip
                      key={skill}
                      label={skill}
                      selected={skills.includes(skill)}
                      onPress={() => toggleSkill(skill)}
                    />
                  ))}
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <DotButton
                  label="Cancel"
                  variant="secondary"
                  size="sm"
                  onPress={() => setEditing(false)}
                  style={{ flex: 1 }}
                />
                <DotButton
                  label="Save changes"
                  size="sm"
                  loading={saveMutation.isPending}
                  onPress={() =>
                    saveMutation.mutate({
                      name: name.trim(),
                      bio: bio.trim() || null,
                      location: location.trim() || null,
                      skills,
                    })
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </DotCard>
          ) : (
            <>
              {/* Skills */}
              <View style={{ gap: spacing.sm }}>
                <DotSectionHeader eyebrow="CAPABILITIES" title="Skills & expertise" />
                <DotCard variant="surface" padding="md">
                  {data.profile.skills.length > 0 ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                      {data.profile.skills.map((skill) => (
                        <DotBadge key={skill} label={skill} tone="emerald" />
                      ))}
                    </View>
                  ) : (
                    <DotText variant="bodySmall" tone="secondary">
                      No skills listed yet. Tap Edit to add your builder skills.
                    </DotText>
                  )}
                </DotCard>
              </View>

              {/* Active Workspace Role Switcher */}
              {data.roles.length > 1 ? (
                <View style={{ gap: spacing.sm }}>
                  <DotSectionHeader eyebrow="WORKSPACE" title="Active role" />
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {data.roles.map((r) => (
                      <DotChip
                        key={r}
                        label={r.replace("_", " ")}
                        selected={data.profile.activeRole === r}
                        onPress={() => handleSwitchRole(r)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Programme & Entitlements */}
              <View style={{ gap: spacing.sm }}>
                <DotSectionHeader eyebrow="ENTITLEMENTS" title="Programmes & integrations" />
                <DotCard
                  variant="surface"
                  padding="md"
                  onPress={() => router.push("/programme/dot-build-2027")}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <View style={{ gap: 2 }}>
                    <DotText variant="h3">DOT BUILD 2027</DotText>
                    <DotText variant="caption" tone="secondary">
                      {data.dotBuild.enrolled
                        ? `Enrolled · ${data.dotBuild.entitlementsActive}/${data.dotBuild.entitlementsTotal} benefits active`
                        : data.dotBuild.applicationStatus
                          ? `Application status: ${data.dotBuild.applicationStatus}`
                          : "Optional 90-day builder cohort"}
                    </DotText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={palette.inkMuted} />
                </DotCard>
              </View>

              {/* Appearance & Device Settings */}
              <View style={{ gap: spacing.sm }}>
                <DotSectionHeader eyebrow="PREFERENCES" title="Appearance & device" />
                <DotCard variant="surface" padding="md" style={{ gap: 14 }}>
                  <View style={{ gap: 8 }}>
                    <DotText variant="caption" tone="secondary" weight="700">
                      THEME
                    </DotText>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      {(
                        [
                          { id: "dark", label: "Dark Ink" },
                          { id: "light", label: "Light" },
                          { id: "system", label: "System" },
                        ] as Array<{ id: ThemePreference; label: string }>
                      ).map((opt) => (
                        <Pressable
                          key={opt.id}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => undefined);
                            setPreference(opt.id);
                          }}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: radii.md,
                            backgroundColor:
                              preference === opt.id ? palette.emeraldSoft : palette.surfaceElevated,
                            borderWidth: 1,
                            borderColor:
                              preference === opt.id ? palette.emerald : palette.border,
                            alignItems: "center",
                          }}
                        >
                          <DotText
                            variant="caption"
                            weight="700"
                            tone={preference === opt.id ? "emerald" : "secondary"}
                          >
                            {opt.label}
                          </DotText>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <View
                    style={{
                      paddingTop: 12,
                      borderTopWidth: 1,
                      borderTopColor: palette.border,
                      gap: 8,
                    }}
                  >
                    <DotButton
                      label="Enable push notifications"
                      variant="secondary"
                      size="sm"
                      onPress={handleEnableNotifications}
                      leftIcon={<Ionicons name="notifications-outline" size={16} color={palette.ink} />}
                    />
                    {notifStatus ? (
                      <DotText variant="caption" tone="secondary">
                        {notifStatus}
                      </DotText>
                    ) : null}
                  </View>

                  <View
                    style={{
                      paddingTop: 12,
                      borderTopWidth: 1,
                      borderTopColor: palette.border,
                      gap: 4,
                    }}
                  >
                    <DotText variant="caption" tone="muted" mono>
                      DOT Native v{MOBILE_ENV.appVersion} · {MOBILE_ENV.appEnv.toUpperCase()}
                    </DotText>
                    <DotText variant="caption" tone="muted" numberOfLines={1}>
                      API: {MOBILE_ENV.apiBaseUrl}
                    </DotText>
                  </View>
                </DotCard>
              </View>

              <DotButton label="Sign out" variant="danger" onPress={handleSignOut} />
            </>
          )}
        </>
      ) : null}
    </DotScreen>
  );
}
