import React, { useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { MOBILE_VENTURE_STAGES, type MobileVentureStage } from "@dot/mobile-shared";
import { useDotTheme } from "../../src/theme/ThemeProvider";
import {
  attachMobileVentureDocument,
  fetchMobileVentureDetail,
  updateMobileVenture,
} from "../../src/lib/api";
import { getSupabaseClient } from "../../src/lib/supabase";
import { DotScreen } from "../../src/components/ui/DotScreen";
import {
  DotBadge,
  DotButton,
  DotCard,
  DotChip,
  DotEmptyState,
  DotInput,
  DotSectionHeader,
  DotSkeletonBlock,
  DotText,
} from "../../src/components/ui/DotPrimitives";

export default function VentureWorkspaceDetailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id?: string }>();
  const ventureId = typeof params.id === "string" ? params.id : "";
  const { palette, spacing, radii } = useDotTheme();

  const detailQuery = useQuery({
    queryKey: ["mobile-venture-detail", ventureId],
    queryFn: () => fetchMobileVentureDetail(ventureId),
    enabled: Boolean(ventureId),
  });

  const data = detailQuery.data?.data;
  const venture = data?.venture;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [stage, setStage] = useState<MobileVentureStage>("Idea");
  const [description, setDescription] = useState("");
  const [businessModel, setBusinessModel] = useState("");
  const [uploading, setUploading] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  async function handleOpenDocument(doc: {
    id: string;
    storagePath: string | null;
    externalUrl: string | null;
  }) {
    setOpeningDocId(doc.id);
    try {
      if (doc.storagePath) {
        const supabase = getSupabaseClient();
        const bucket = doc.storagePath.startsWith("ventures/") ? "venture-documents" : "documents";
        const cleanPath = doc.storagePath.replace(/^storage:\/\/[^/]+\//, "");
        const { data: signed, error } = await supabase.storage
          .from(bucket)
          .createSignedUrl(cleanPath, 300);
        if (error || !signed?.signedUrl) {
          throw new Error(error?.message || "Could not generate download link.");
        }
        await Linking.openURL(signed.signedUrl);
        return;
      }
      if (doc.externalUrl && /^https:\/\//i.test(doc.externalUrl)) {
        await Linking.openURL(doc.externalUrl);
        return;
      }
      Alert.alert("Unavailable", "No downloadable file or HTTPS link is attached to this record.");
    } catch (err) {
      Alert.alert(
        "Unable to open document",
        err instanceof Error ? err.message : "Could not open attached document.",
      );
    } finally {
      setOpeningDocId(null);
    }
  }

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof updateMobileVenture>[1]) =>
      updateMobileVenture(ventureId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["mobile-venture-detail", ventureId] }),
        queryClient.invalidateQueries({ queryKey: ["mobile-ventures"] }),
        queryClient.invalidateQueries({ queryKey: ["mobile-home"] }),
      ]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setEditing(false);
    },
    onError: (err) => {
      Alert.alert("Update failed", err instanceof Error ? err.message : "Could not save changes.");
    },
  });

  function beginEdit() {
    if (!venture) return;
    setName(venture.name);
    setTagline(venture.tagline ?? "");
    setStage((MOBILE_VENTURE_STAGES.includes(venture.stage as MobileVentureStage)
      ? venture.stage
      : "Idea") as MobileVentureStage);
    setDescription(venture.description ?? "");
    setBusinessModel(venture.businessModel ?? "");
    setEditing(true);
  }

  async function uploadAssetToVenture(paramsUpload: {
    uri: string;
    fileName: string;
    mimeType: string;
    sizeBytes?: number;
  }) {
    setUploading(true);
    try {
      const supabase = getSupabaseClient();
      const response = await fetch(paramsUpload.uri);
      const blob = await response.blob();
      const safeName = paramsUpload.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `ventures/${ventureId}/${Date.now()}_${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from("venture-documents")
        .upload(storagePath, blob, {
          contentType: paramsUpload.mimeType,
          upsert: false,
        });

      if (uploadErr) {
        throw new Error(uploadErr.message);
      }

      await attachMobileVentureDocument(ventureId, {
        title: paramsUpload.fileName,
        docType: paramsUpload.mimeType.includes("pdf") ? "pitch_deck" : "traction_evidence",
        visibility: "investor",
        storagePath,
        externalUrl: null,
        mimeType: paramsUpload.mimeType,
        sizeBytes: paramsUpload.sizeBytes ?? null,
      });

      await queryClient.invalidateQueries({ queryKey: ["mobile-venture-detail", ventureId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (err) {
      Alert.alert(
        "Upload failed",
        err instanceof Error ? err.message : "Unable to upload file to venture workspace.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handlePickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission required", "Allow photo library access to upload venture visuals.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    await uploadAssetToVenture({
      uri: asset.uri,
      fileName: asset.fileName || `venture-media-${Date.now()}.jpg`,
      mimeType: asset.mimeType || "image/jpeg",
      sizeBytes: asset.fileSize,
    });
  }

  async function handlePickDocument() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*", "text/plain"],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const doc = picked.assets[0];
    await uploadAssetToVenture({
      uri: doc.uri,
      fileName: doc.name,
      mimeType: doc.mimeType || "application/pdf",
      sizeBytes: doc.size,
    });
  }

  function handleSubmitForReview() {
    Alert.alert(
      "Submit venture for DOT review?",
      "Editing locks while reviewers evaluate your venture for discovery publication.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Submit",
          onPress: () => updateMutation.mutate({ action: "submit_for_review" }),
        },
      ],
    );
  }

  return (
    <DotScreen
      edges={["top", "bottom"]}
      refreshing={detailQuery.isRefetching}
      onRefresh={() => detailQuery.refetch()}
      fromCache={Boolean(detailQuery.data?.fromCache)}
    >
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

        {venture && venture.canEdit && venture.isEditableStatus && !editing ? (
          <DotButton label="Edit venture" variant="secondary" size="sm" onPress={beginEdit} />
        ) : null}
      </View>

      {detailQuery.isLoading && !venture ? (
        <View style={{ gap: spacing.md }}>
          <DotSkeletonBlock height={160} />
          <DotSkeletonBlock height={120} />
        </View>
      ) : !venture ? (
        <DotEmptyState
          title="Venture unavailable"
          description="This venture could not be loaded or you do not have access."
          ctaLabel="Back to Build"
          onCta={() => router.back()}
        />
      ) : (
        <>
          {/* Venture Identity Hero */}
          <DotCard variant="hero" padding="lg" style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <DotBadge
                label={venture.lifecycleStatus.replace("_", " ")}
                tone={venture.lifecycleStatus === "published" ? "emerald" : "gold"}
              />
              <DotText variant="caption" tone="heroMuted">
                {venture.sector} · {venture.stage}
              </DotText>
            </View>
            <DotText variant="h1" tone="hero">
              {venture.name}
            </DotText>
            {venture.tagline ? (
              <DotText variant="bodySmall" tone="heroMuted">
                {venture.tagline}
              </DotText>
            ) : null}

            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <DotButton
                label="Ask GRIOT"
                size="sm"
                onPress={() =>
                  router.push({
                    pathname: "/griot",
                    params: {
                      prompt: `Help me strengthen ${venture.name} (${venture.stage} in ${venture.sector}) for customer traction and investment readiness.`,
                    },
                  } as never)
                }
                leftIcon={<Ionicons name="sparkles" size={15} color={palette.emeraldOnFill} />}
                style={{ flex: 1 }}
              />
              {venture.canSubmit &&
              (venture.lifecycleStatus === "draft" ||
                venture.lifecycleStatus === "changes_requested") ? (
                <DotButton
                  label="Submit review"
                  variant="gold"
                  size="sm"
                  loading={updateMutation.isPending}
                  onPress={handleSubmitForReview}
                  style={{ flex: 1 }}
                />
              ) : null}
            </View>
          </DotCard>

          {venture.reviewFeedback ? (
            <DotCard variant="gold" padding="md" style={{ gap: 4 }}>
              <DotText variant="caption" tone="gold" weight="700">
                REVIEWER FEEDBACK
              </DotText>
              <DotText variant="bodySmall">{venture.reviewFeedback}</DotText>
            </DotCard>
          ) : null}

          {editing ? (
            <DotCard variant="surface" padding="lg" style={{ gap: spacing.md }}>
              <DotText variant="h3">Edit venture details</DotText>
              <DotInput label="Venture name" value={name} onChangeText={setName} />
              <DotInput label="Tagline" value={tagline} onChangeText={setTagline} />
              <View style={{ gap: 8 }}>
                <DotText variant="caption" tone="secondary" weight="700">
                  STAGE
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
                label="Problem & Solution"
                multiline
                value={description}
                onChangeText={setDescription}
                style={{ minHeight: 90, textAlignVertical: "top" }}
              />
              <DotInput
                label="Business Model"
                multiline
                value={businessModel}
                onChangeText={setBusinessModel}
                style={{ minHeight: 78, textAlignVertical: "top" }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <DotButton
                  label="Cancel"
                  variant="secondary"
                  size="sm"
                  onPress={() => setEditing(false)}
                  style={{ flex: 1 }}
                />
                <DotButton
                  label="Save"
                  size="sm"
                  loading={updateMutation.isPending}
                  onPress={() =>
                    updateMutation.mutate({
                      action: "update",
                      name: name.trim(),
                      tagline: tagline.trim() || null,
                      stage,
                      description: description.trim() || null,
                      businessModel: businessModel.trim() || null,
                    })
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </DotCard>
          ) : (
            <>
              <View style={{ gap: spacing.sm }}>
                <DotSectionHeader eyebrow="STRATEGY" title="Problem, solution & model" />
                <DotCard variant="surface" padding="md" style={{ gap: 10 }}>
                  <View style={{ gap: 4 }}>
                    <DotText variant="caption" tone="muted" weight="700">
                      PROBLEM & SOLUTION
                    </DotText>
                    <DotText variant="bodySmall" tone="secondary">
                      {venture.description ||
                        "Not documented yet. Tap Edit venture to capture the problem and solution."}
                    </DotText>
                  </View>
                  <View
                    style={{
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: palette.border,
                      gap: 4,
                    }}
                  >
                    <DotText variant="caption" tone="muted" weight="700">
                      BUSINESS MODEL
                    </DotText>
                    <DotText variant="bodySmall" tone="secondary">
                      {venture.businessModel ||
                        "Define how this venture earns revenue and scales across markets."}
                    </DotText>
                  </View>
                </DotCard>
              </View>

              {/* Team Members */}
              <View style={{ gap: spacing.sm }}>
                <DotSectionHeader
                  eyebrow="TEAM"
                  title={`Collaborators (${data?.members.length ?? 0})`}
                />
                {(data?.members ?? []).length === 0 ? (
                  <DotCard variant="surface" padding="md">
                    <DotText variant="bodySmall" tone="secondary">
                      Solo venture workspace. Invite cofounders and editors from DOT Build.
                    </DotText>
                  </DotCard>
                ) : (
                  data!.members.map((m) => (
                    <DotCard
                      key={m.id}
                      variant="surface"
                      padding="md"
                      style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
                    >
                      <View>
                        <DotText variant="h3">{m.name}</DotText>
                        <DotText variant="caption" tone="muted">
                          {m.title || m.role.replace("_", " ")}
                          {m.dotId ? ` · ${m.dotId}` : ""}
                        </DotText>
                      </View>
                      <DotBadge label={m.role.replace("_", " ")} tone="emerald" />
                    </DotCard>
                  ))
                )}
              </View>

              {/* Documents & Native Media Uploads */}
              <View style={{ gap: spacing.sm }}>
                <DotSectionHeader
                  eyebrow="ARTIFACTS"
                  title={`Documents & media (${data?.documents.length ?? 0})`}
                />
                {venture.canEdit ? (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <DotButton
                      label="Add photo"
                      variant="secondary"
                      size="sm"
                      loading={uploading}
                      onPress={handlePickPhoto}
                      leftIcon={<Ionicons name="image-outline" size={16} color={palette.ink} />}
                      style={{ flex: 1 }}
                    />
                    <DotButton
                      label="Attach PDF"
                      variant="secondary"
                      size="sm"
                      loading={uploading}
                      onPress={handlePickDocument}
                      leftIcon={<Ionicons name="document-attach-outline" size={16} color={palette.ink} />}
                      style={{ flex: 1 }}
                    />
                  </View>
                ) : null}

                {(data?.documents ?? []).length === 0 ? (
                  <DotCard variant="surface" padding="md">
                    <DotText variant="bodySmall" tone="secondary">
                      No pitch deck or traction files attached yet.
                    </DotText>
                  </DotCard>
                ) : (
                  data!.documents.map((doc) => (
                    <Pressable
                      key={doc.id}
                      disabled={openingDocId === doc.id}
                      onPress={() => void handleOpenDocument(doc)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${doc.title}`}
                    >
                      <DotCard
                        variant="surface"
                        padding="md"
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          opacity: openingDocId === doc.id ? 0.6 : 1,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <DotText variant="h3" numberOfLines={1}>
                            {doc.title}
                          </DotText>
                          <DotText variant="caption" tone="muted">
                            {doc.docType.replace("_", " ")} · {doc.visibility} · Tap to open
                          </DotText>
                        </View>
                        <Ionicons
                          name={doc.storagePath ? "download-outline" : "open-outline"}
                          size={18}
                          color={palette.emerald}
                        />
                      </DotCard>
                    </Pressable>
                  ))
                )}
              </View>

              {/* Traction Metrics */}
              {(data?.metrics ?? []).length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <DotSectionHeader eyebrow="TRACTION" title="Reported milestones & metrics" />
                  {data!.metrics.map((metric) => (
                    <DotCard key={metric.id} variant="surface" padding="md" style={{ gap: 6 }}>
                      <DotText variant="h3">{metric.periodLabel}</DotText>
                      {metric.tractionSummary ? (
                        <DotText variant="bodySmall" tone="secondary">
                          {metric.tractionSummary}
                        </DotText>
                      ) : null}
                      <View style={{ flexDirection: "row", gap: 16 }}>
                        {metric.customersCount !== null ? (
                          <DotText variant="caption" tone="emerald" mono>
                            Customers: {metric.customersCount}
                          </DotText>
                        ) : null}
                        {metric.monthlyRevenueUsd !== null ? (
                          <DotText variant="caption" tone="gold" mono>
                            MRR: ${metric.monthlyRevenueUsd}
                          </DotText>
                        ) : null}
                      </View>
                    </DotCard>
                  ))}
                </View>
              ) : null}
            </>
          )}
        </>
      )}
    </DotScreen>
  );
}
