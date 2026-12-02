import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

const MAX_WEBHOOK_BYTES = 256 * 1024;

/**
 * Paystack webhook — the authoritative, server-to-server credit path.
 * Verifies the HMAC-SHA512 signature, validates currency & kobo total,
 * returns HTTP 500 on transient DB/RPC failures so Paystack retries cleanly,
 * and flags dispute/refund events for finance review.
 */
export const Route = createFileRoute("/api/public/webhooks/paystack")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.PAYSTACK_SECRET_KEY;
        if (!secret) return new Response("Not configured", { status: 500 });

        const raw = await request.text();
        if (Buffer.byteLength(raw, "utf8") > MAX_WEBHOOK_BYTES) {
          return new Response("Payload too large", { status: 413 });
        }

        const signature = (request.headers.get("x-paystack-signature") ?? "").trim().toLowerCase();
        const expected = createHmac("sha512", secret).update(raw).digest("hex").toLowerCase();

        const sigBuf = Buffer.from(signature);
        const expBuf = Buffer.from(expected);
        if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let event: {
          event?: string;
          data?: {
            reference?: string;
            status?: string;
            amount?: number;
            currency?: string;
            channel?: string;
            paid_at?: string;
            transaction?: { reference?: string };
          };
        };
        try {
          event = JSON.parse(raw);
        } catch {
          return new Response("Bad payload", { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const reference = event.data?.reference ?? event.data?.transaction?.reference;

        // Handle dispute / refund / failure lifecycle signals
        if (
          event.event === "charge.dispute.create" ||
          event.event === "refund.processed" ||
          event.event === "charge.failed"
        ) {
          if (!reference) return new Response("Ignored", { status: 200 });
          const nextStatus =
            event.event === "charge.dispute.create"
              ? "disputed"
              : event.event === "refund.processed"
                ? "refunded"
                : "failed";
          const query = supabaseAdmin
            .from("payments")
            .update({
              status: nextStatus,
              metadata: { webhook_event: event.event, received_at: new Date().toISOString() },
            })
            .eq("reference", reference);
          const { error: statusErr } =
            nextStatus === "failed" ? await query.is("credited_at", null) : await query;
          if (statusErr) {
            console.error("[paystack-webhook] failed updating event status:", statusErr);
            return new Response("Database error", { status: 500 });
          }
          return new Response("OK", { status: 200 });
        }

        if (event.event !== "charge.success" || !reference) {
          return new Response("Ignored", { status: 200 });
        }

        const { data: payment, error: lookupErr } = await supabaseAdmin
          .from("payments")
          .select("*")
          .eq("reference", reference)
          .maybeSingle();

        if (lookupErr) {
          console.error("[paystack-webhook] payment lookup failed:", lookupErr);
          return new Response("Database error", { status: 500 });
        }

        if (!payment || payment.credited_at) {
          return new Response("OK", { status: 200 });
        }

        const expectedKobo = Math.round(Number(payment.naira_amount) * 100);
        const currencyOk = !event.data?.currency || event.data.currency.toUpperCase() === "NGN";
        if (event.data?.status !== "success" || event.data?.amount !== expectedKobo || !currencyOk) {
          const mismatchStatus =
            event.data?.status !== "success" ? "failed" : "amount_mismatch";
          const { error: mismatchErr } = await supabaseAdmin
            .from("payments")
            .update({ status: mismatchStatus })
            .eq("reference", reference)
            .is("credited_at", null);
          if (mismatchErr) {
            console.error("[paystack-webhook] mismatch update failed:", mismatchErr);
            return new Response("Database error", { status: 500 });
          }
          return new Response("OK", { status: 200 });
        }

        const { error: updErr } = await supabaseAdmin
          .from("payments")
          .update({
            status: "success",
            paystack_reference: reference,
            channel: event.data.channel,
            paid_at: event.data.paid_at,
          })
          .eq("reference", reference)
          .is("credited_at", null);

        if (updErr) {
          console.error("[paystack-webhook] payment status update failed:", updErr);
          return new Response("Database error", { status: 500 });
        }

        const { error: rpcErr } = await supabaseAdmin.rpc("credit_paystack_payment", {
          _reference: reference,
        });

        if (rpcErr) {
          console.error("[paystack-webhook] credit_paystack_payment failed:", rpcErr);
          return new Response("Credit error", { status: 500 });
        }

        return new Response("OK", { status: 200 });
      },
    },
  },
});
