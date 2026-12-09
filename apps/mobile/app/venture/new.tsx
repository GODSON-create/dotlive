import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  MOBILE_INDUSTRIES,
  MOBILE_VENTURE_STAGES,
  type MobileVentureStage,
} from "@dot/mobile-shared";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import { createMobileVenture } from "../../src/lib/api";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotButton,
  DotCard,
  DotChip,
  DotInput,
  DotText,
} from "../../src/components/ui/DotPrimitives";

export default function CreateVentureModalScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, spacing, radii } = useDotTheme();

  const [name, setName] = useState("");
  const [sector, setSector] = useState<string>("AI & Data");
  const [stage, setStage] = useState<MobileVentureStage>("Idea");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [businessModel, setBusinessModel] = useState("");
  const [country, setCountry] = useState("");
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: createMobileVenture,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["mobile-ventures"] }),
        queryClient.invalidateQueries({ queryKey: ["mobile-home"] }),
        queryClient.invalidateQueries({ queryKey: ["mobile-profile"] }),
      ]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.back();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not create venture.");
    },
  });

  function handleSubmit() {
    setError(null);
    if (name.trim().length < 2) {
      setError("Enter a venture name (at least 2 characters).");
      return;
    }
    createMutation.mutate({
      name: name.trim(),
      sector,
      stage,
      tagline: tagline.trim() || null,
      description: description.trim() || null,
      businessModel: businessModel.trim() || null,
      country: country.trim() || null,
      city: null,
      websiteUrl: null,
    });
  }

  return (
    <DotScreen keyboardAvoiding edges={["top", "bottom"]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View>
          <DotText variant="eyebrow" tone="emerald">
            BUILD BY DOT
          </DotText>
          <DotText variant="h2">Create venture draft</DotText>
        </View>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={{
            width: 38,
            height: 38,
            borderRadius: radii.pill,
            backgroundColor: palette.surfaceElevated,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="close" size={20} color={palette.ink} />
        </Pressable>
      </View>

      <DotCard variant="surface" padding="lg" style={{ gap: spacing.md }}>
        <DotInput
          label="Venture name *"
          placeholder="e.g. TerraPulse Coldchain"
          value={name}
          onChangeText={setName}
        />

        <DotInput
          label="One-line summary"
          placeholder="What problem do you solve and for whom?"
          value={tagline}
          onChangeText={setTagline}
        />

        <View style={{ gap: 8 }}>
          <DotText variant="caption" tone="secondary" weight="700">
            INDUSTRY SECTOR
          </DotText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {MOBILE_INDUSTRIES.map((ind) => (
              <DotChip
                key={ind}
                label={ind}
                selected={sector === ind}
                onPress={() => setSector(ind)}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <DotText variant="caption" tone="secondary" weight="700">
            VENTURE STAGE
          </DotText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {MOBILE_VENTURE_STAGES.map((st) => (
              <DotChip
                key={st}
                label={st}
                selected={stage === st}
                onPress={() => setStage(st)}
              />
            ))}
          </View>
        </View>

        <DotInput
          label="Problem & solution (optional)"
          placeholder="Describe the industry workflow you are improving or automating..."
          multiline
          value={description}
          onChangeText={setDescription}
          style={{ minHeight: 86, textAlignVertical: "top" }}
        />

        <DotInput
          label="Business model (optional)"
          placeholder="How does this venture generate sustainable revenue?"
          multiline
          value={businessModel}
          onChangeText={setBusinessModel}
          style={{ minHeight: 72, textAlignVertical: "top" }}
        />

        <DotInput
          label="Primary country (optional)"
          placeholder="e.g. Nigeria, Kenya, Ghana"
          value={country}
          onChangeText={setCountry}
        />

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

        <DotButton
          label="Save venture draft"
          loading={createMutation.isPending}
          onPress={handleSubmit}
        />
      </DotCard>
    </DotScreen>
  );
}
