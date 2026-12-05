import { createServerFn } from "@tanstack/react-start";
import { randomUUID } from "crypto";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { parseWalletSettings, quoteCheckout } from "@/lib/wallet-pricing";

const PAYSTACK_BASE = "https://api.paystack.co";

function unwrapPayload(data: unknown): unknown {
  return data && typeof data === "object" && "data" in data
    ? (data as { data: unknown }).data
    : data;
}

function isSafeCallbackUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    const isLocal =
      (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
      (url.protocol === "http:" || url.protocol === "https:");

    if (isLocal) {
      if (process.env.NODE_ENV === "production" && !process.env.ALLOW_LOCAL_CALLBACK) {
        return false;
      }
      return url.pathname === "/wallet" || url.pathname.startsWith("/wallet/");
    }

    if (url.protocol !== "https:") return false;

    const allowedOrigins = new Set<string>(["https://dotlive.cv", "https://www.dotlive.cv"]);
    const configuredOrigin = process.env.APP_ORIGIN?.trim();
    if (configuredOrigin) {
      try {
        allowedOrigins.add(new URL(configuredOrigin).origin);
      } catch {
        // ignore malformed env
      }
    }
    const vercelUrl = process.env.VERCEL_URL?.trim();
    if (vercelUrl) {
      allowedOrigins.add(`https://${vercelUrl.replace(/^https?:\/\//, "")}`);
    }

    if (!allowedOrigins.has(url.origin)) {
      return false;
    }

    return url.pathname === "/wallet" || url.pathname.startsWith("/wallet/");
  } catch {
    return false;
  }
}

const initInput = z.object({
  dotAmount: z.number().int().positive().max(10_000_000),
  callbackUrl: z.string().url().refine(isSafeCallbackUrl, "Invalid callback URL"),
});

const quoteInput = z.object({
  dotAmount: z.number().int().positive().max(10_000_000),
});

const verifyInput = z.object({
  reference: z.string().min(6).max(120),
});

function makeReference(userId: string): string {
  const token = randomUUID().replace(/-/g, "").slice(0, 12);
  return `dot_${userId.slice(0, 8)}_${Date.now()}_${token}`;
}

/**
 * Read-only server pricing quote for non-cash DOT platform credits.
 * Surfaces exact server-held pricing and honest FX availability before checkout.
 */
export const getWalletCheckoutQuote = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => quoteInput.parse(unwrapPayload(data)))
  .handler(async ({ data }) => {
    const configured = Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: settingsRows, error } = await supabaseAdmin
        .from("wallet_settings")
        .select("key, value, updated_at");
      if (error) {
        return {
          configured,
          ok: false as const,
          reason: "Pricing settings are temporarily unavailable.",
        };
      }
      const settings = parseWalletSettings(settingsRows ?? []);
      const quote = quoteCheckout(settings, data.dotAmount);
      if (!quote.ok) {
        return {
          configured,
          ok: false as const,
          reason: quote.reason,
          minPurchaseDot: settings.minPurchaseDot,
          priceUsdPerDot: settings.purchasePriceUsd,
        };
      }
      return {
        configured,
        ok: true as const,
        dotAmount: quote.dotAmount,
        usdAmount: quote.usdAmount,
        nairaAmount: quote.nairaAmount,
        priceUsdPerDot: quote.priceUsd,
        ngnPerUsd: quote.ngnPerUsd,
        minPurchaseDot: settings.minPurchaseDot,
      };
    } catch {
      return {
        configured,
        ok: false as const,
        reason: "Server pricing service is not configured in this environment.",
      };
    }
  });

/**
 * Step 1 — create a pending payment record and a Paystack hosted-checkout
 * session. The wallet is NOT credited here; crediting only happens after
 * verification (verifyPaystackPayment or the webhook).
 */
export const initPaystackPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => initInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) throw new Error("Payment provider is not configured");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Block suspended accounts and frozen wallets before collecting payment
    const [{ data: profileRow, error: profErr }, { data: walletRow, error: walErr }] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("email, suspended").eq("id", userId).maybeSingle(),
        supabaseAdmin.from("wallets").select("status").eq("user_id", userId).maybeSingle(),
      ]);

    if (profErr) throw new Error("Could not verify account status");
    if (walErr) throw new Error("Could not verify wallet status");
    if (profileRow?.suspended) throw new Error("Suspended accounts cannot purchase credits");
    const walletStatus = (walletRow as { status?: string } | null)?.status;
    if (walletStatus && walletStatus !== "active") {
      throw new Error(`Wallet is ${walletStatus} — contact support before purchasing credits`);
    }

    const email = (claims as { email?: string }).email || profileRow?.email || undefined;
    if (!email) throw new Error("No email on file for this account");

    // Price and FX come only from server-held settings; never from the client.
    const { data: settingsRows, error: sErr } = await supabaseAdmin
      .from("wallet_settings")
      .select("key, value, updated_at");
    if (sErr) throw new Error("Could not load DOT pricing");
    const quote = quoteCheckout(parseWalletSettings(settingsRows ?? []), data.dotAmount);
    if (!quote.ok) throw new Error(quote.reason);

    const dotAmount = quote.dotAmount;
    const nairaAmount = quote.nairaAmount;
    const reference = makeReference(userId);

    const { error: insertErr } = await supabaseAdmin.from("payments").insert({
      user_id: userId,
      reference,
      dot_amount: dotAmount,
      naira_amount: nairaAmount,
      usd_amount: quote.usdAmount,
      price_usd_per_dot: quote.priceUsd,
      fx_ngn_per_usd: quote.ngnPerUsd,
      status: "pending",
    });
    if (insertErr) throw new Error(insertErr.message);

    const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: quote.koboAmount,
        currency: "NGN",
        reference,
        callback_url: data.callbackUrl,
        metadata: {
          user_id: userId,
          dot_amount: dotAmount,
          payment_purpose: "dot_credits",
        },
      }),
    });

    let body: { status?: boolean; message?: string; data?: { authorization_url?: string } } = {};
    try {
      body = (await res.json()) as typeof body;
    } catch {
      body = { status: false, message: "Invalid response from payment gateway" };
    }

    if (!res.ok || !body.status || !body.data?.authorization_url) {
      await supabaseAdmin
        .from("payments")
        .update({ status: "failed", metadata: { error: body.message ?? `HTTP ${res.status}` } })
        .eq("reference", reference);
      throw new Error(body.message || "Could not start payment");
    }

    return {
      authorizationUrl: body.data.authorization_url,
      reference,
      nairaAmount,
      usdAmount: quote.usdAmount,
    };
  });

/**
 * Step 2 — verify a payment with Paystack and credit the wallet (idempotent).
 * Safe to call multiple times; the DB function only credits once.
 */
export const verifyPaystackPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => verifyInput.parse(unwrapPayload(data)))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) throw new Error("Payment provider is not configured");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: payment, error: pErr } = await supabaseAdmin
      .from("payments")
      .select("*")
      .eq("reference", data.reference)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!payment) throw new Error("Payment not found");
    if (payment.user_id !== userId) throw new Error("Not your payment");

    // Already credited — return current balance
    if (payment.credited_at) {
      const { data: w } = await supabaseAdmin
        .from("wallets")
        .select("balance")
        .eq("user_id", userId)
        .maybeSingle();
      return {
        status: "success" as const,
        balance: Number(w?.balance ?? 0),
        dotAmount: Number(payment.dot_amount),
        nairaAmount: Number(payment.naira_amount),
      };
    }

    const res = await fetch(
      `${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(data.reference)}`,
      { headers: { Authorization: `Bearer ${secret}` } },
    );

    if (!res.ok) {
      throw new Error("Payment gateway verification temporarily unavailable");
    }

    let body: {
      status?: boolean;
      data?: {
        status?: string;
        amount?: number;
        currency?: string;
        channel?: string;
        paid_at?: string;
        reference?: string;
      };
    };
    try {
      body = (await res.json()) as typeof body;
    } catch {
      throw new Error("Invalid verification response from payment gateway");
    }

    const tx = body.data;
    const expectedKobo = Math.round(Number(payment.naira_amount) * 100);

    // Do NOT prematurely overwrite async pending/ongoing channels to failed (avoids webhook race)
    if (tx && (tx.status === "pending" || tx.status === "ongoing" || tx.status === "queued")) {
      return {
        status: "pending" as const,
        balance: 0,
        dotAmount: Number(payment.dot_amount),
        nairaAmount: Number(payment.naira_amount),
      };
    }

    const currencyOk = !tx?.currency || tx.currency.toUpperCase() === "NGN";
    if (
      !body.status ||
      !tx ||
      tx.status !== "success" ||
      tx.amount !== expectedKobo ||
      !currencyOk
    ) {
      const failureStatus =
        tx?.status === "success"
          ? "amount_mismatch"
          : tx?.status === "abandoned"
            ? "abandoned"
            : "failed";
      await supabaseAdmin
        .from("payments")
        .update({ status: failureStatus })
        .eq("reference", data.reference)
        .is("credited_at", null);
      return {
        status: "failed" as const,
        balance: 0,
        dotAmount: Number(payment.dot_amount),
        nairaAmount: Number(payment.naira_amount),
      };
    }

    const { error: updErr } = await supabaseAdmin
      .from("payments")
      .update({
        status: "success",
        paystack_reference: tx.reference,
        channel: tx.channel,
        paid_at: tx.paid_at,
      })
      .eq("reference", data.reference)
      .is("credited_at", null);
    if (updErr) throw new Error(updErr.message);

    const { data: balance, error: cErr } = await supabaseAdmin.rpc("credit_paystack_payment", {
      _reference: data.reference,
    });
    if (cErr) throw new Error(cErr.message);

    return {
      status: "success" as const,
      balance: Number(balance ?? 0),
      dotAmount: Number(payment.dot_amount),
      nairaAmount: Number(payment.naira_amount),
    };
  });
