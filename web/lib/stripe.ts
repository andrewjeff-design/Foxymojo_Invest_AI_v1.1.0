import Stripe from "stripe";
import { ConfigurationError } from "@/lib/config";

export function stripeClient() {
  if (!process.env.STRIPE_SECRET_KEY) throw new ConfigurationError("Stripe");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

export function priceFor(interval: "monthly" | "annual") {
  const id = interval === "annual" ? process.env.STRIPE_PRO_ANNUAL_PRICE_ID : process.env.STRIPE_PRO_MONTHLY_PRICE_ID;
  if (!id) throw new ConfigurationError(`Stripe ${interval} price`);
  return id;
}
