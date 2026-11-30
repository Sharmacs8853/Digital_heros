import "server-only";
import { formatOrderNumber } from "@dh/core";
import type { Db } from "@/server/shared/db";
import type { Stripe } from "@/server/shared/stripe";
import { getCart } from "@/server/modules/cart";
import {
  CartNotReadyError,
  PaymentProviderError,
  PaymentsNotConfiguredError,
} from "./orders.errors";
import { attachCheckoutSession, cancelUnpaidOrder, insertOrder } from "./orders.repository";

type Customer = { id: string; email: string };

/**
 * Start paying for the caller's cart (PRD §5).
 * 1. Re-price the whole cart on the server (the browser never sends amounts).
 * 2. Snapshot it into an order in "quote" status.
 * 3. Open a Stripe Checkout Session for exactly those amounts.
 * The order only becomes paid when Stripe confirms it (see confirmCheckoutSession).
 */
export async function startCheckout(deps: {
  userDb: Db;
  adminDb: Db;
  catalogDb: Db;
  stripe: Stripe | null;
  appUrl: string;
  customer: Customer;
}): Promise<{ orderId: string; url: string }> {
  const { userDb, adminDb, catalogDb, stripe, appUrl, customer } = deps;
  if (!stripe) throw new PaymentsNotConfiguredError("Payments aren't set up yet");

  const cart = await getCart(userDb, catalogDb);
  if (!cart.canCheckout || !cart.totals) {
    throw new CartNotReadyError(
      cart.lines.length === 0
        ? "Your cart is empty"
        : "Some items in your cart can't be ordered yet. Fix or remove them first.",
    );
  }

  const order = await insertOrder(adminDb, {
    userId: customer.id,
    email: customer.email,
    totals: cart.totals,
    items: cart.lines.map((line) => ({
      designId: line.designId,
      productId: line.productId!,
      productSlug: line.productSlug!,
      productName: line.productName!,
      designName: line.designName,
      quantity: line.quantity,
      config: line.config,
      designDocument: line.designDocument,
      breakdown: line.breakdown!,
    })),
  });

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        client_reference_id: order.id,
        customer_email: customer.email,
        metadata: { order_id: order.id, order_number: formatOrderNumber(order.orderNumber) },
        payment_intent_data: { metadata: { order_id: order.id } },
        // One Stripe line per cart line, at the line's TAX-INCLUSIVE total, so Stripe
        // charges exactly what we computed (no re-rounding of unit prices).
        line_items: cart.lines.map((line) => ({
          quantity: 1,
          price_data: {
            currency: line.breakdown!.currency.toLowerCase(),
            unit_amount: line.breakdown!.total,
            product_data: {
              name: `${line.productName} — ${line.designName}`,
              description: `${line.quantity} units · incl. ${line.breakdown!.tax.label}`,
            },
          },
        })),
        success_url: `${appUrl}/orders/${order.id}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/cart?checkout=cancelled`,
      },
      // Retrying this request (network blip) can never create a second session.
      { idempotencyKey: `checkout-${order.id}` },
    );
  } catch (error) {
    throw new PaymentProviderError("Couldn't start the payment", { cause: error });
  }

  await attachCheckoutSession(adminDb, order.id, session.id);
  if (!session.url) throw new PaymentProviderError("Stripe returned no checkout URL");
  return { orderId: order.id, url: session.url };
}

export type ConfirmResult = "paid" | "already_paid" | "amount_mismatch" | "not_found" | "unpaid";

/**
 * Mark the order paid IF Stripe says this session is paid. Called by the webhook
 * (source of truth) and by the success page (so the customer sees the result even
 * before the webhook arrives). Idempotent: the DB function changes an order once.
 */
export async function confirmCheckoutSession(
  adminDb: Db,
  session: Stripe.Checkout.Session,
): Promise<ConfirmResult> {
  if (session.payment_status !== "paid") return "unpaid";
  const orderId = session.metadata?.order_id ?? session.client_reference_id;
  if (!orderId || session.amount_total === null) return "not_found";

  const paymentIntent =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  const { data, error } = await adminDb.rpc("mark_order_paid", {
    p_order_id: orderId,
    p_session_id: session.id,
    p_payment_intent_id: paymentIntent ?? "",
    p_amount_minor: session.amount_total,
    p_currency: session.currency ?? "",
  });
  if (error)
    throw new PaymentProviderError(`mark_order_paid failed: ${error.message}`, { cause: error });

  const result = data as ConfirmResult;
  if (result === "amount_mismatch") {
    // Never ship an order whose payment doesn't match; flag it loudly for staff.
    console.error("Stripe amount does not match order", { orderId, sessionId: session.id });
  }
  return result;
}

/** Success page fallback: ask Stripe directly about the session. */
export async function confirmBySessionId(
  adminDb: Db,
  stripe: Stripe,
  sessionId: string,
): Promise<ConfirmResult> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  return confirmCheckoutSession(adminDb, session);
}

export async function expireCheckoutSession(adminDb: Db, session: Stripe.Checkout.Session) {
  await cancelUnpaidOrder(adminDb, session.id, "Checkout session expired");
}
