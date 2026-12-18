import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  BUILDER_OBJECTIVES,
  EXPERIENCE_LEVELS,
  MOBILE_INDUSTRIES,
  MOBILE_SKILLS_CATALOG,
  MOBILE_VENTURE_STAGES,
  type BuilderObjectiveId,
  type ExperienceLevelId,
  type MobileSelfAssignableRole,
  type MobileVentureStage,
} from "@dot/mobile-shared";
import { useDotAuth } from "../../src/providers/AuthProvider";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { submitMobileOnboarding } from "../../src/lib/api";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotChip,
  DotInput,
  DotProgressBar,
  DotText,
} from "../../src/components/ui/DotPrimitives";

const TOTAL_STEPS = 4;

export default function ProgressiveOnboardingScreen() {
  const router = useRouter();
  const { palette, spacing, radii } = useDotTheme();
  const { bootstrap, user, refreshBootstrap, markOnboardingSkipped } = useDotAuth();

  const [step, setStep] = useState(1);
  const [name, setName] = useState(
    bootstrap?.profile.name || (user?.user_metadata?.name as string | undefined) || "",
  );
  const [username, setUsername] = useState(bootstrap?.profile.username || "");
  const [location, setLocation] = useState(bootstrap?.profile.location || "");
  const [objective, setObjective] = useState<BuilderObjectiveId>("create_venture");
  const [roles, setRoles] = useState<MobileSelfAssignableRole[]>(["founder"]);
  const [industry, setIndustry] = useState<string>(bootstrap?.profile.industry || "AI & Data");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevelId>("first_time");
  const [skills, setSkills] = useState<string[]>(bootstrap?.profile.skills ?? []);
  const [ventureName, setVentureName] = useState("");
  const [ventureStage, setVentureStage] = useState<MobileVentureStage>("Idea");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleRole(role: MobileSelfAssignableRole) {
    setRoles((prev) => {
      if (prev.includes(role)) {
        return prev.length > 1 ? prev.filter((r) => r !== role) : prev;
      }
      return [...prev, role];
    });
  }

  function toggleSkill(skill: string) {
    setSkills((prev) =>
      prev.includes(skill)
        ? prev.filter((s) => s !== skill)
        : prev.length < 8
          ? [...prev, skill]
          : prev,
    );
  }

  function handleObjectiveSelect(id: BuilderObjectiveId, defaultRole: MobileSelfAssignableRole) {
    Haptics.selectionAsync().catch(() => undefined);
    setObjective(id);
    if (!roles.includes(defaultRole)) {
      setRoles([defaultRole]);
    }
  }

  function handleNext() {
    setError(null);
    if (step === 1 && name.trim().length < 2) {
      setError("Tell us your name so builders know who they are collaborating with.");
      return;
    }
    if (step < TOTAL_STEPS) {
      Haptics.selectionAsync().catch(() => undefined);
      setStep((s) => s + 1);
    }
  }

  async function handleFinish() {
    setError(null);
    setBusy(true);
    try {
      await submitMobileOnboarding({
        name: name.trim() || "Builder",
        username: username.trim() || null,
        location: location.trim() || null,
        industry,
        bio: null,
        skills,
        objective,
        experienceLevel,
        roles,
        ventureName: ventureName.trim() || null,
        ventureStage,
      });
      await refreshBootstrap();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save onboarding profile.");
    } finally {
      setBusy(false);
    }
  }

  function handleSkip() {
    markOnboardingSkipped();
    router.replace("/(tabs)");
  }

  return (
    <DotScreen keyboardAvoiding edges={["top", "bottom"]}>
      {/* Top progress header */}
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {step > 1 ? (
            <Pressable
              onPress={() => setStep((s) => s - 1)}
              hitSlop={10}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Ionicons name="chevron-back" size={18} color={palette.inkSecondary} />
              <DotText variant="bodySmall" tone="secondary" weight="600">
                Back
              </DotText>
            </Pressable>
          ) : (
            <DotBadge label={`Step ${step} of ${TOTAL_STEPS}`} tone="emerald" />
          )}

          <Pressable onPress={handleSkip} hitSlop={10}>
            <DotText variant="bodySmall" tone="muted" weight="600">
              Skip for now
            </DotText>
          </Pressable>
        </View>
        <DotProgressBar progress={step / TOTAL_STEPS} />
      </View>

      {step === 1 ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ gap: 6 }}>
            <DotText variant="eyebrow" tone="emerald">
              BUILDER PROFILE
            </DotText>
            <DotText variant="h1">Introduce yourself</DotText>
            <DotText variant="bodySmall" tone="secondary">
              You can enrich your profile anytime. Start with the essentials so your BUILD Home
              feels personal.
            </DotText>
          </View>

          <DotCard variant="surface" padding="lg" style={{ gap: spacing.md }}>
            <DotInput
              label="Full name *"
              placeholder="e.g. Chinedu Eze"
              autoCapitalize="words"
              value={name}
              onChangeText={setName}
            />
            <DotInput
              label="Username (optional)"
              placeholder="e.g. chinedu.builds"
              autoCapitalize="none"
              autoCorrect={false}
              value={username}
              onChangeText={setUsername}
              helper="Letters, numbers, dots, hyphens, or underscores."
            />
            <DotInput
              label="City & Country (optional)"
              placeholder="e.g. Lagos, Nigeria"
              value={location}
              onChangeText={setLocation}
            />
          </DotCard>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ gap: 6 }}>
            <DotText variant="eyebrow" tone="gold">
              PRIMARY INTENT
            </DotText>
            <DotText variant="h1">What brings you to BUILD?</DotText>
            <DotText variant="bodySmall" tone="secondary">
              We tailor your Home command centre around what matters most right now.
            </DotText>
          </View>

          <View style={{ gap: spacing.sm }}>
            {BUILDER_OBJECTIVES.map((item) => {
              const selected = objective === item.id;
              return (
                <DotCard
                  key={item.id}
                  variant={selected ? "emerald" : "surface"}
                  padding="md"
                  onPress={() => handleObjectiveSelect(item.id, item.defaultRole)}
                  style={{ gap: 4 }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <DotText variant="h3" tone={selected ? "emerald" : "primary"}>
                      {item.title}
                    </DotText>
                    <Ionicons
                      name={selected ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={selected ? palette.emerald : palette.inkMuted}
                    />
                  </View>
                  <DotText variant="bodySmall" tone="secondary">
                    {item.subtitle}
                  </DotText>
                </DotCard>
              );
            })}
          </View>

          <View style={{ gap: 8 }}>
            <DotText variant="caption" tone="secondary" weight="700">
              WORKSPACE ROLES
            </DotText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {(
                [
                  { id: "founder", label: "Founder" },
                  { id: "builder", label: "Builder / Engineer" },
                  { id: "community_leader", label: "Community Leader" },
                  { id: "vendor", label: "Specialist / Operator" },
                ] as const
              ).map((r) => (
                <DotChip
                  key={r.id}
                  label={r.label}
                  selected={roles.includes(r.id)}
                  onPress={() => toggleRole(r.id)}
                />
              ))}
            </View>
          </View>
        </View>
      ) : null}

      {step === 3 ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: 6 }}>
            <DotText variant="eyebrow" tone="emerald">
              EXPERTISE & FOCUS
            </DotText>
            <DotText variant="h1">Your sector & skills</DotText>
            <DotText variant="bodySmall" tone="secondary">
              Helps BUILD match you with relevant collaborators, ventures, and learning tracks.
            </DotText>
          </View>

          <View style={{ gap: 8 }}>
            <DotText variant="caption" tone="secondary" weight="700">
              PRIMARY INDUSTRY
            </DotText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {MOBILE_INDUSTRIES.map((ind) => (
                <DotChip
                  key={ind}
                  label={ind}
                  selected={industry === ind}
                  onPress={() => setIndustry(ind)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <DotText variant="caption" tone="secondary" weight="700">
              EXPERIENCE LEVEL
            </DotText>
            <View style={{ gap: 8 }}>
              {EXPERIENCE_LEVELS.map((lvl) => {
                const selected = experienceLevel === lvl.id;
                return (
                  <Pressable
                    key={lvl.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setExperienceLevel(lvl.id);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      borderRadius: radii.md,
                      backgroundColor: selected ? palette.emeraldSoft : palette.surface,
                      borderWidth: 1,
                      borderColor: selected ? palette.emerald : palette.border,
                    }}
                  >
                    <View>
                      <DotText variant="bodySmall" weight="700" tone={selected ? "emerald" : "primary"}>
                        {lvl.label}
                      </DotText>
                      <DotText variant="caption" tone="muted">
                        {lvl.description}
                      </DotText>
                    </View>
                    <Ionicons
                      name={selected ? "radio-button-on" : "radio-button-off"}
                      size={18}
                      color={selected ? palette.emerald : palette.inkMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <DotText variant="caption" tone="secondary" weight="700">
              CORE SKILLS (UP TO 8)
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
        </View>
      ) : null}

      {step === 4 ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: 6 }}>
            <DotText variant="eyebrow" tone="gold">
              READY TO LAUNCH
            </DotText>
            <DotText variant="h1">Personalise your workspace</DotText>
            <DotText variant="bodySmall" tone="secondary">
              Optional: give your venture idea a working name, or jump straight into BUILD Home.
            </DotText>
          </View>

          {objective === "create_venture" ? (
            <DotCard variant="surface" padding="lg" style={{ gap: spacing.md }}>
              <DotInput
                label="Working venture name (optional)"
                placeholder="e.g. Kora Logistics AI"
                value={ventureName}
                onChangeText={setVentureName}
              />
              <View style={{ gap: 8 }}>
                <DotText variant="caption" tone="secondary" weight="600">
                  Current stage
                </DotText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {MOBILE_VENTURE_STAGES.slice(0, 4).map((st) => (
                    <DotChip
                      key={st}
                      label={st}
                      selected={ventureStage === st}
                      onPress={() => setVentureStage(st)}
                    />
                  ))}
                </View>
              </View>
            </DotCard>
          ) : null}

          <DotCard variant="hero" padding="lg" style={{ gap: 12 }}>
            <DotText variant="eyebrow" tone="emerald">
              YOUR PERSONALISED COMMAND CENTRE
            </DotText>
            <DotText variant="h2" tone="hero">
              {name.trim() || "Builder"} · {industry}
            </DotText>
            <DotText variant="bodySmall" tone="heroMuted">
              Home will prioritize{" "}
              {objective === "create_venture"
                ? "venture creation, validation milestones, and readiness tracking"
                : objective === "join_venture"
                  ? "builder matching, open venture teams, and cofounder discovery"
                  : objective === "develop_skills"
                    ? "structured builder paths, exercises, and practical AI playbooks"
                    : "programmes like DOT BUILD 2027, communities, and ecosystem events"}
              .
            </DotText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {roles.map((r) => (
                <DotBadge key={r} label={r.replace("_", " ")} tone="emerald" />
              ))}
              {skills.slice(0, 3).map((s) => (
                <DotBadge key={s} label={s} tone="neutral" />
              ))}
            </View>
          </DotCard>
        </View>
      ) : null}

      {error ? (
        <View
          style={{
            padding: 12,
            borderRadius: radii.inner,
            backgroundColor: palette.dangerSoft,
          }}
        >
          <DotText variant="caption" tone="danger" weight="600">
            {error}
          </DotText>
        </View>
      ) : null}

      <View style={{ marginTop: spacing.xs }}>
        {step < TOTAL_STEPS ? (
          <DotButton
            label="Continue"
            onPress={handleNext}
            rightIcon={<Ionicons name="arrow-forward" size={18} color={palette.emeraldOnFill} />}
          />
        ) : (
          <DotButton
            label="Enter BUILD"
            loading={busy}
            onPress={handleFinish}
            rightIcon={<Ionicons name="sparkles" size={18} color={palette.emeraldOnFill} />}
          />
        )}
      </View>
    </DotScreen>
  );
}
