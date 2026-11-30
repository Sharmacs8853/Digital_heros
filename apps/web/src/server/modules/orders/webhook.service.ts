import "server-only";
import type { Db } from "@/server/shared/db";
import type { Stripe } from "@/server/shared/stripe";
import { confirmCheckoutSession, expireCheckoutSession } from "./checkout.service";

/**
 * Handle one VERIFIED Stripe event. Stripe retries deliveries, so events are recorded
 * in stripe_events and a repeat is acknowledged without doing anything twice.
 */
export async function handleStripeEvent(adminDb: Db, event: Stripe.Event): Promise<void> {
  const { data: seen } = await adminDb
    .from("stripe_events")
    .select("id")
    .eq("id", event.id)
    .maybeSingle();
  if (seen) return;

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await confirmCheckoutSession(adminDb, event.data.object);
      break;
    case "checkout.session.expired":
      await expireCheckoutSession(adminDb, event.data.object);
      break;
    default:
      // Not interesting to us; acknowledged so Stripe stops retrying.
      break;
  }

  // Recorded only after successful handling: a failure makes Stripe retry.
  await adminDb
    .from("stripe_events")
    .upsert({ id: event.id, type: event.type }, { onConflict: "id", ignoreDuplicates: true });
}
