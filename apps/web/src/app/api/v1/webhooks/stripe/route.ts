import { serverEnv } from "@/lib/env/server";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { getStripe, type Stripe } from "@/server/shared/stripe";
import { handleStripeEvent } from "@/server/modules/orders";

/**
 * POST /api/v1/webhooks/stripe — Stripe's server calls this; it is the source of
 * truth for payments. The signature is verified against the RAW body, so nobody
 * can fake a "paid" event. Returns 2xx only when the event was handled, so Stripe
 * retries anything that failed.
 */
export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = serverEnv().STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return apiError(503, "PAYMENTS_NOT_CONFIGURED", "Stripe webhook is not configured");
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return apiError(400, "MISSING_SIGNATURE", "Missing Stripe-Signature header");

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return apiError(400, "INVALID_SIGNATURE", "Webhook signature verification failed");
  }

  try {
    await handleStripeEvent(createAdminDb(), event);
    return Response.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook handling failed", event.type, event.id, error);
    return apiError(500, "WEBHOOK_FAILED", "Could not handle the event; Stripe will retry");
  }
}
