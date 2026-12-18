import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Link2, Loader2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { StatusIndicator } from "@/components/dot/DotPrimitives";
import {
  getMyPingStatus,
  getNotificationPreferencesFn,
  startPingLink,
  unlinkPingAccount,
  updateNotificationPreferencesFn,
} from "@/lib/ping.functions";
import type { NotificationPreferences } from "@/lib/ping/contracts";

const PREF_ITEMS: { key: keyof NotificationPreferences; label: string; hint: string }[] = [
  { key: "ping_notifications_enabled", label: "Deliver alerts on PING by DOT", hint: "Master toggle for BUILD → PING by DOT notification triggers" },
  { key: "venture_reviews", label: "Venture review updates", hint: "Status updates (never exposes confidential financials)" },
  { key: "milestone_approvals", label: "Milestone approvals", hint: "Shareable milestone progress alerts" },
  { key: "application_updates", label: "Application status changes", hint: "Programme, cohort, and pitchathon status" },
  { key: "opportunity_alerts", label: "Relevant opportunities", hint: "Curated DOT ecosystem programmes and FINDR milestones" },
  { key: "learning_reminders", label: "Learning reminders", hint: "Course progress and certificate milestones" },
  { key: "investment_enquiries", label: "Investment enquiries", hint: "Alert only — confidential details remain inside BUILD" },
];

export function PingAccountPanel() {
  const qc = useQueryClient();
  const getStatus = useServerFn(getMyPingStatus);
  const startLink = useServerFn(startPingLink);
  const unlink = useServerFn(unlinkPingAccount);
  const getPrefs = useServerFn(getNotificationPreferencesFn);
  const savePrefs = useServerFn(updateNotificationPreferencesFn);

  const statusQuery = useQuery({
    queryKey: ["my-ping-status"],
    queryFn: () => getStatus(),
    staleTime: 60_000,
  });

  const prefsQuery = useQuery({
    queryKey: ["my-notification-preferences"],
    queryFn: () => getPrefs(),
    staleTime: 60_000,
  });

  const startMutation = useMutation({
    mutationFn: () => startLink(),
    onSuccess: (res) => {
      if (res.ok && res.authorizeUrl) {
        window.location.href = res.authorizeUrl;
      } else {
        toast.info("Ping credentials are not configured in this environment yet.");
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not start Ping link"),
  });

  const unlinkMutation = useMutation({
    mutationFn: () => unlink({ data: { reason: "User unlinked from BUILD settings" } }),
    onSuccess: () => {
      toast.success("Ping account unlinked.");
      void qc.invalidateQueries({ queryKey: ["my-ping-status"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not unlink Ping"),
  });

  const prefMutation = useMutation({
    mutationFn: (next: NotificationPreferences) => savePrefs({ data: next }),
    onSuccess: (res) => {
      qc.setQueryData(["my-notification-preferences"], res.preferences);
      toast.success("Notification preferences updated.");
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not save preferences"),
  });

  const pingStatus = statusQuery.data;
  const prefs = prefsQuery.data;

  function togglePref(key: keyof NotificationPreferences, checked: boolean) {
    if (!prefs) return;
    prefMutation.mutate({ ...prefs, [key]: checked });
  }

  return (
    <div className="space-y-4">
      {/* Ping Account Connection Card (Part B1) */}
      <div className="rounded-[20px] border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Link2 className="size-4 text-primary" />
            PING by DOT Account Link
          </p>
          {pingStatus?.state === "linked" ? (
            <StatusIndicator label="Linked" tone="emerald" />
          ) : pingStatus?.state === "not_linked" ? (
            <StatusIndicator label="Ready to Link" tone="gold" />
          ) : (
            <StatusIndicator label="Awaiting Ping Env" tone="neutral" />
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          {pingStatus?.state === "linked"
            ? `Linked to PING ID ${pingStatus.pingUserId} since ${new Date(pingStatus.linkedAt).toLocaleDateString()}.`
            : "Connect your PING by DOT identity using a signed one-time handshake — zero passwords shared and zero auth tokens in URLs."}
        </p>

        {pingStatus?.state === "linked" ? (
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-full text-destructive hover:text-destructive"
            disabled={unlinkMutation.isPending}
            onClick={() => unlinkMutation.mutate()}
          >
            {unlinkMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Unlink className="size-3.5" />
            )}
            Unlink Ping account
          </Button>
        ) : (
          <Button
            variant="default"
            size="sm"
            className="h-9 rounded-full"
            disabled={startMutation.isPending || pingStatus?.state !== "not_linked"}
            onClick={() => startMutation.mutate()}
          >
            {startMutation.isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            {pingStatus?.state === "not_linked"
              ? "Connect Ping account"
              : "Ping server keys pending"}
          </Button>
        )}
      </div>

      {/* User Notification Preferences (Part B3) */}
      {prefs && (
        <div className="rounded-[20px] border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Bell className="size-4 text-primary" />
              Ping Notification Preferences
            </p>
            {prefMutation.isPending && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Notification previews never include confidential financials, wallet balances, or private investor terms.
          </p>
          <div className="divide-y divide-border/70">
            {PREF_ITEMS.map((item) => (
              <div key={item.key} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <Label
                    htmlFor={`pref-${item.key}`}
                    className="cursor-pointer text-xs font-medium text-foreground"
                  >
                    {item.label}
                  </Label>
                  <p className="text-[11px] text-muted-foreground">{item.hint}</p>
                </div>
                <Checkbox
                  id={`pref-${item.key}`}
                  checked={prefs[item.key]}
                  disabled={
                    prefMutation.isPending ||
                    (item.key !== "ping_notifications_enabled" && !prefs.ping_notifications_enabled)
                  }
                  onCheckedChange={(v) => togglePref(item.key, Boolean(v))}
                  className="mt-0.5"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
