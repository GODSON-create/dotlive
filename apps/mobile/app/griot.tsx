import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useDotTheme } from "../src/theme/ThemeProvider";
import { fetchMobileGriotStatus, sendMobileGriotPrompt } from "../src/lib/api";
import { DotScreen } from "../src/components/ui/DotScreen";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotInput,
  DotText,
} from "../src/components/ui/DotPrimitives";

interface MessageItem {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
}

export default function GriotModalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prompt?: string }>();
  const { palette, spacing, radii } = useDotTheme();

  const [prompt, setPrompt] = useState(typeof params.prompt === "string" ? params.prompt : "");
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [busy, setBusy] = useState(false);

  const statusQuery = useQuery({
    queryKey: ["mobile-griot-status"],
    queryFn: fetchMobileGriotStatus,
  });

  const status = statusQuery.data;

  async function handleSend(textToSend?: string) {
    const clean = (textToSend ?? prompt).trim();
    if (clean.length < 2) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: clean }]);
    setPrompt("");
    setBusy(true);

    try {
      const res = await sendMobileGriotPrompt({ prompt: clean, contextType: "venture" });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: res.reply ? "assistant" : "system",
          text:
            res.reply ||
            res.error ||
            "GRIOT AI service is not connected on this environment yet.",
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "system",
          text:
            err instanceof Error
              ? err.message
              : "GRIOT AI backend is currently unavailable on this server.",
        },
      ]);
    } finally {
      setBusy(false);
    }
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name="sparkles" size={20} color={palette.emerald} />
          <DotText variant="h2">GRIOT AI</DotText>
          {status ? (
            <DotBadge
              label={status.configured ? "Connected" : status.state.replace("_", " ")}
              tone={status.configured ? "emerald" : "gold"}
            />
          ) : null}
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

      <DotCard variant={status?.configured ? "emerald" : "surface"} padding="md" style={{ gap: 8 }}>
        <DotText variant="h3">Intelligent Building Companion</DotText>
        <DotText variant="bodySmall" tone="secondary">
          {status?.message ||
            "Checking GRIOT AI service status via authenticated BUILD backend..."}
        </DotText>
      </DotCard>

      {/* Suggested Contextual Prompts */}
      {status?.suggestedPrompts?.length ? (
        <View style={{ gap: 8 }}>
          <DotText variant="caption" tone="secondary" weight="700">
            SUGGESTED FOR YOUR CONTEXT
          </DotText>
          {status.suggestedPrompts.map((item) => (
            <Pressable
              key={item}
              onPress={() => setPrompt(item)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 11,
                borderRadius: radii.md,
                backgroundColor: palette.surface,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <DotText variant="bodySmall">{item}</DotText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Conversation transcript */}
      {messages.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          {messages.map((m) => (
            <DotCard
              key={m.id}
              variant={
                m.role === "user"
                  ? "elevated"
                  : m.role === "assistant"
                    ? "emerald"
                    : "gold"
              }
              padding="md"
              style={{ gap: 4 }}
            >
              <DotText
                variant="caption"
                weight="700"
                tone={
                  m.role === "user"
                    ? "muted"
                    : m.role === "assistant"
                      ? "emerald"
                      : "gold"
                }
              >
                {m.role === "user" ? "YOU" : m.role === "assistant" ? "GRIOT AI" : "SERVICE NOTICE"}
              </DotText>
              <DotText variant="bodySmall">{m.text}</DotText>
            </DotCard>
          ))}
        </View>
      ) : null}

      <DotCard variant="surface" padding="md" style={{ gap: spacing.sm }}>
        <DotInput
          label="Ask GRIOT"
          placeholder="Ask about your venture model, validation sprint, or AI automation..."
          multiline
          value={prompt}
          onChangeText={setPrompt}
          style={{ minHeight: 74, textAlignVertical: "top" }}
        />
        <DotButton
          label={status?.configured ? "Send to GRIOT" : "Test GRIOT connection"}
          loading={busy}
          disabled={prompt.trim().length < 2}
          onPress={() => handleSend()}
          leftIcon={<Ionicons name="send" size={16} color={palette.emeraldOnFill} />}
        />
      </DotCard>
    </DotScreen>
  );
}
