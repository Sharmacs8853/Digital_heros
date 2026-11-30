import "server-only";
import Stripe from "stripe";
import { serverEnv } from "@/lib/env/server";

let client: Stripe | null | undefined;

/**
 * Stripe adapter (ENGINEERING_PLAN: payment gateway behind one module).
 * Returns null when STRIPE_SECRET_KEY isn't configured, so the rest of the app
 * keeps working and checkout says "payments aren't set up" instead of crashing.
 */
export function getStripe(): Stripe | null {
  if (client === undefined) {
    const key = serverEnv().STRIPE_SECRET_KEY;
    client = key ? new Stripe(key, { appInfo: { name: "Digital Heroes" } }) : null;
  }
  return client;
}

export type { Stripe };
