import { useState } from "react";
import { Send, Loader2, ArrowRight, CheckCircle2, User, UserPlus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatDot } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Step = "details" | "confirm" | "done";

interface SavedRecipient {
  dotId: string;
  name: string;
}

export function TransferDialog({
  balance,
  pendingHold = 0,
  myDotId,
  triggerClassName,
  triggerSize = "default",
}: {
  balance: number;
  pendingHold?: number;
  myDotId?: string | null;
  triggerClassName?: string;
  triggerSize?: "default" | "sm" | "lg";
}) {
  const qc = useQueryClient();
  const availableBalance = Math.max(0, balance - pendingHold);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("details");
  const [recipientId, setRecipientId] = useState("");
  const [recipientName, setRecipientName] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveContact, setSaveContact] = useState(true);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());

  const [savedRecipients, setSavedRecipients] = useState<SavedRecipient[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const data = localStorage.getItem("dot-saved-recipients");
      return data ? (JSON.parse(data) as SavedRecipient[]) : [];
    } catch {
      return [];
    }
  });

  const parsedAmount = Math.floor(Number(amountInput) || 0);

  function reset() {
    setStep("details");
    setRecipientId("");
    setRecipientName(null);
    setAmountInput("");
    setNote("");
    setBusy(false);
    setSaveContact(true);
    setRequestKey(crypto.randomUUID());
  }

  function close(o: boolean) {
    setOpen(o);
    if (!o) setTimeout(reset, 200);
  }

  function deleteContact(dotIdToDelete: string) {
    const updated = savedRecipients.filter((r) => r.dotId !== dotIdToDelete);
    setSavedRecipients(updated);
    localStorage.setItem("dot-saved-recipients", JSON.stringify(updated));
    toast.success("Recipient removed");
  }

  async function handleLookup() {
    const code = recipientId.trim().toUpperCase();
    if (!code) {
      toast.error("Enter a DOT ID");
      return;
    }
    if (myDotId && code === myDotId.toUpperCase()) {
      toast.error("You cannot transfer to yourself");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Enter a whole-number DOT amount greater than 0");
      return;
    }
    if (parsedAmount > availableBalance) {
      toast.error(
        pendingHold > 0
          ? `Amount exceeds available balance (${formatDot(availableBalance)} DOT after ${formatDot(pendingHold)} DOT on hold)`
          : "Amount exceeds your available balance",
      );
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("lookup_verified_recipient", { _dot_id: code });
      if (error) throw error;
      if (!data) {
        toast.error("That DOT ID can't receive transfers. Both members must be verified.");
        return;
      }
      setRecipientName(data);
      setStep("confirm");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Lookup failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleTransfer() {
    const code = recipientId.trim().toUpperCase();
    setBusy(true);
    try {
      const { error } = await supabase.rpc("request_dot_transfer", {
        _recipient_dot_id: code,
        _amount: parsedAmount,
        _note: note.trim(),
        _idempotency_key: requestKey,
      });
      if (error) throw error;

      if (saveContact) {
        setSavedRecipients((prev) => {
          if (prev.some((r) => r.dotId.toUpperCase() === code)) return prev;
          const updated = [...prev, { dotId: code, name: recipientName ?? code }];
          localStorage.setItem("dot-saved-recipients", JSON.stringify(updated));
          return updated;
        });
      }

      void qc.invalidateQueries({ queryKey: ["wallet"] });
      void qc.invalidateQueries({ queryKey: ["transfer-requests"] });
      setStep("done");
      toast.success("Transfer request submitted for review");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Transfer failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button variant="gold" size={triggerSize} className={cn(triggerClassName ?? "w-full")}>
          <Send className="size-3.5" /> Send DOT
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        {step === "details" && (
          <>
            <DialogHeader>
              <DialogTitle>Send DOT Credits</DialogTitle>
              <DialogDescription>
                Request an internal credit transfer to another verified member. A finance admin
                reviews the request before credits move. DOT credits are non-cash platform utility
                credits.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="recipient">Recipient DOT ID</Label>
                <Input
                  id="recipient"
                  placeholder="DOT-100042"
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  className="font-mono uppercase"
                  maxLength={20}
                />
              </div>

              {savedRecipients.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Saved Contacts</Label>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-muted/40 p-2">
                    {savedRecipients.map((contact) => (
                      <div
                        key={contact.dotId}
                        className="inline-flex items-center overflow-hidden rounded-full border border-border bg-card text-xs transition-colors hover:border-primary/50"
                      >
                        <button
                          type="button"
                          onClick={() => setRecipientId(contact.dotId)}
                          className="inline-flex h-8 items-center gap-1.5 pl-2.5 pr-1.5 text-left"
                        >
                          <User className="size-3 shrink-0 text-muted-foreground" />
                          <span className="font-medium text-foreground">{contact.name}</span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            ({contact.dotId})
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${contact.name}`}
                          onClick={() => deleteContact(contact.dotId)}
                          className="inline-flex size-8 items-center justify-center text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="t-amount">Amount (whole DOT)</Label>
                <Input
                  id="t-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ""))}
                  placeholder="100"
                />
                <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                  <span>Available: {formatDot(availableBalance)} DOT</span>
                  <span>
                    {pendingHold > 0
                      ? `${formatDot(pendingHold)} DOT on hold`
                      : "Reviewed before settlement"}
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-note">Note (optional)</Label>
                <Input
                  id="t-note"
                  placeholder="What's this for?"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={120}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="hero" onClick={handleLookup} disabled={busy}>
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ArrowRight className="size-4" />
                )}
                Continue
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "confirm" && (
          <>
            <DialogHeader>
              <DialogTitle>Confirm transfer request</DialogTitle>
              <DialogDescription>
                Your balance is reserved upon submission and settled only after admin approval.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
                <Row label="To" value={recipientName ?? recipientId} />
                <Row label="DOT ID" value={recipientId.toUpperCase()} mono />
                <Row label="Amount" value={`${formatDot(parsedAmount)} DOT`} />
                {note.trim() && <Row label="Note" value={note.trim()} />}
              </div>

              {!savedRecipients.some(
                (r) => r.dotId.toUpperCase() === recipientId.trim().toUpperCase(),
              ) && (
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="save-contact"
                    checked={saveContact}
                    onCheckedChange={(checked) => setSaveContact(!!checked)}
                  />
                  <Label
                    htmlFor="save-contact"
                    className="flex cursor-pointer items-center gap-1 text-xs text-muted-foreground"
                  >
                    <UserPlus className="size-3.5" /> Save contact for future transfers
                  </Label>
                </div>
              )}
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setStep("details")} disabled={busy}>
                Back
              </Button>
              <Button variant="hero" onClick={handleTransfer} disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" />}
                Request {formatDot(parsedAmount)} DOT transfer
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "done" && (
          <>
            <DialogHeader>
              <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
                <CheckCircle2 className="size-6 text-primary" />
              </div>
              <DialogTitle className="text-center">Request submitted</DialogTitle>
              <DialogDescription className="text-center">
                {formatDot(parsedAmount)} DOT to {recipientName} is pending finance review.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="hero" className="w-full" onClick={() => close(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span
        className={
          mono ? "break-all text-right font-mono text-xs font-medium" : "text-right font-medium"
        }
      >
        {value}
      </span>
    </div>
  );
}
