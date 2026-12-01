import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  listAdminVenturesFn,
  transitionVentureLifecycleFn,
} from "@/lib/ventures.functions";
import {
  getAurionIntegrationStatus,
  getPlatformFeatureFlags,
  setPlatformFeatureFlagFn,
} from "@/lib/feature-flags.functions";
import { FEATURE_FLAG_KEYS, type FeatureFlagKey } from "@/lib/feature-flags";
import {
  VENTURE_STATUS_META,
  type VentureLifecycleStatus,
} from "@/lib/ventures";
import { StatusIndicator } from "@/components/dot/DotPrimitives";

export function AdminVentureReviewPanel() {
  const qc = useQueryClient();
  const listVentures = useServerFn(listAdminVenturesFn);
  const transition = useServerFn(transitionVentureLifecycleFn);
  const getFlags = useServerFn(getPlatformFeatureFlags);
  const setFlag = useServerFn(setPlatformFeatureFlagFn);
  const getAurion = useServerFn(getAurionIntegrationStatus);

  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  const venturesQuery = useQuery({
    queryKey: ["admin-ventures"],
    queryFn: () => listVentures(),
  });
  const flagsQuery = useQuery({
    queryKey: ["platform-feature-flags"],
    queryFn: () => getFlags(),
  });
  const aurionQuery = useQuery({
    queryKey: ["aurion-integration-status"],
    queryFn: () => getAurion(),
  });

  const transitionMutation = useMutation({
    mutationFn: (params: {
      ventureId: string;
      toStatus: VentureLifecycleStatus;
      feedback?: string;
    }) =>
      transition({
        data: {
          ventureId: params.ventureId,
          toStatus: params.toStatus,
          feedback: params.feedback ?? null,
        },
      }),
    onSuccess: (_res, vars) => {
      toast.success(`Venture updated to ${VENTURE_STATUS_META[vars.toStatus].label}.`);
      void qc.invalidateQueries({ queryKey: ["admin-ventures"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Review action failed"),
  });

  const flagMutation = useMutation({
    mutationFn: (params: { key: FeatureFlagKey; enabled: boolean }) =>
      setFlag({ data: params }),
    onSuccess: () => {
      toast.success("Feature flag updated.");
      void qc.invalidateQueries({ queryKey: ["platform-feature-flags"] });
      void qc.invalidateQueries({ queryKey: ["aurion-integration-status"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Flag update failed"),
  });

  const ventures = venturesQuery.data?.ventures ?? [];

  return (
    <div className="mt-6 space-y-8">
      {/* Venture Review Queue */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-foreground">
            Venture Review Queue
          </h2>
          <p className="text-xs text-muted-foreground">
            Review submitted ventures before founders can publish them to discovery. Every state
            transition is written to the immutable venture audit log.
          </p>
        </div>

        {venturesQuery.isPending ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading ventures…
          </div>
        ) : !venturesQuery.data?.schemaReady ? (
          <div className="rounded-[16px] border border-gold/30 bg-gold/5 p-4 text-sm text-muted-foreground">
            Migration <span className="font-mono">0009_dot_foundation_ventures_and_flags.sql</span>{" "}
            has not been applied to this database yet.
          </div>
        ) : ventures.length === 0 ? (
          <div className="rounded-[16px] border border-border bg-card p-6 text-sm text-muted-foreground">
            No ventures registered yet.
          </div>
        ) : (
          <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
            {ventures.map((v) => {
              const status = v.lifecycle_status as VentureLifecycleStatus;
              const meta = VENTURE_STATUS_META[status] ?? VENTURE_STATUS_META.draft;
              const fb = feedbackMap[v.id] ?? "";
              return (
                <div key={v.id} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-foreground">{v.name}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">/{v.slug}</span> · {v.sector} · {v.stage}
                      </p>
                    </div>
                    <StatusIndicator label={meta.label} tone={meta.tone} />
                  </div>

                  {v.description && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">{v.description}</p>
                  )}

                  {["submitted", "under_review", "approved", "published"].includes(status) && (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        value={fb}
                        onChange={(e) =>
                          setFeedbackMap((prev) => ({ ...prev, [v.id]: e.target.value }))
                        }
                        placeholder="Reviewer note (required for changes requested, rejection, or suspension)"
                        className="h-9 text-xs sm:max-w-md"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {status === "submitted" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={transitionMutation.isPending}
                            onClick={() =>
                              transitionMutation.mutate({
                                ventureId: v.id,
                                toStatus: "under_review",
                              })
                            }
                          >
                            Start review
                          </Button>
                        )}
                        {(status === "submitted" || status === "under_review") && (
                          <>
                            <Button
                              size="sm"
                              variant="default"
                              disabled={transitionMutation.isPending}
                              onClick={() =>
                                transitionMutation.mutate({
                                  ventureId: v.id,
                                  toStatus: "approved",
                                  feedback: fb || undefined,
                                })
                              }
                            >
                              <Check className="size-3.5" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={transitionMutation.isPending}
                              onClick={() =>
                                transitionMutation.mutate({
                                  ventureId: v.id,
                                  toStatus: "changes_requested",
                                  feedback: fb,
                                })
                              }
                            >
                              Request changes
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={transitionMutation.isPending}
                              onClick={() =>
                                transitionMutation.mutate({
                                  ventureId: v.id,
                                  toStatus: "rejected",
                                  feedback: fb,
                                })
                              }
                            >
                              <X className="size-3.5" />
                              Reject
                            </Button>
                          </>
                        )}
                        {(status === "approved" || status === "published") && (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={transitionMutation.isPending}
                            onClick={() =>
                              transitionMutation.mutate({
                                ventureId: v.id,
                                toStatus: "suspended",
                                feedback: fb,
                              })
                            }
                          >
                            <ShieldAlert className="size-3.5" />
                            Suspend
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Platform Feature Flags & AURION Adapter Status */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
          <h3 className="font-display text-base font-semibold">Platform Feature Flags</h3>
          <p className="text-xs text-muted-foreground">
            Incomplete cross-system modules stay disabled until their backends are verified.
          </p>
          <div className="divide-y divide-border">
            {FEATURE_FLAG_KEYS.map((key) => {
              const enabled = flagsQuery.data?.[key] ?? false;
              return (
                <div key={key} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="font-mono text-xs text-foreground">{key}</span>
                  <Switch
                    checked={enabled}
                    disabled={flagMutation.isPending}
                    onCheckedChange={(checked) => flagMutation.mutate({ key, enabled: checked })}
                    aria-label={`Toggle ${key}`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
          <h3 className="font-display text-base font-semibold">AURION Adapter Status</h3>
          <p className="text-xs text-muted-foreground">
            Project ref:{" "}
            <span className="font-mono text-foreground">
              {aurionQuery.data?.projectRef ?? "1520b79a-7246-4df9-97ed-696c6324db6b"}
            </span>
          </p>
          <StatusIndicator
            label={aurionQuery.data?.state ?? "Loading"}
            tone={aurionQuery.data?.state === "disabled" ? "neutral" : "gold"}
          />
          {aurionQuery.data?.problems && (
            <ul className="space-y-1 text-xs text-muted-foreground">
              {aurionQuery.data.problems.map((p) => (
                <li key={p}>• {p}</li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
