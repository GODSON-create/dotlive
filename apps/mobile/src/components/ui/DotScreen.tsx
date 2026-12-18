import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useDotTheme } from "../../theme/ThemeProvider";
import { useDotAuth } from "../../providers/AuthProvider";
import { DotText } from "./DotPrimitives";

interface DotScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
  fromCache?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardAvoiding?: boolean;
}

export function DotScreen({
  children,
  scroll = true,
  edges = ["top"],
  refreshing = false,
  onRefresh,
  fromCache = false,
  contentStyle,
  keyboardAvoiding = false,
}: DotScreenProps) {
  const { palette, spacing } = useDotTheme();
  const { isOnline } = useDotAuth();

  const statusBanner =
    !isOnline || fromCache ? (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: palette.goldSoft,
          borderBottomWidth: 1,
          borderBottomColor: palette.goldBorder,
          paddingHorizontal: spacing.md,
          paddingVertical: 8,
        }}
      >
        <Ionicons name="cloud-offline-outline" size={16} color={palette.gold} />
        <DotText variant="caption" tone="gold" weight="600" style={{ flex: 1 }}>
          {!isOnline
            ? "Offline mode · showing cached read-only data. Actions resume when connected."
            : "Showing recently cached data while reconnecting to BUILD."}
        </DotText>
      </View>
    ) : null;

  const body = scroll ? (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={palette.emerald}
            colors={[palette.emerald]}
          />
        ) : undefined
      }
      contentContainerStyle={[
        {
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
          paddingBottom: 112,
          gap: spacing.lg,
        },
        contentStyle,
      ]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, paddingHorizontal: spacing.md }, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: palette.canvas }}>
      {statusBanner}
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}
