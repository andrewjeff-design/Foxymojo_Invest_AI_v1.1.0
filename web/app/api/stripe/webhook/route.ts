import Stripe from "stripe";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripeClient } from "@/lib/stripe";

export const dynamic = "force-dynamic";

function stringValue(value: unknown) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "id" in value && typeof value.id === "string") return value.id;
  return null;
}

async function syncSubscription(subscription: Stripe.Subscription, userHint?: string | null) {
  const admin = createAdminClient();
  const raw = subscription as unknown as Record<string, unknown>;
  const metadata = (raw.metadata || {}) as Record<string, string>;
  const customerId = stringValue(raw.customer);
  let userId = userHint || metadata.user_id || null;
  if (!userId && customerId) {
    const { data } = await admin.from("profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle();
    userId = data?.id || null;
  }
  if (!userId || !customerId) return;
  const firstItem = Array.isArray((raw.items as { data?: unknown[] } | undefined)?.data) ? (raw.items as { data: unknown[] }).data[0] as Record<string, unknown> | undefined : undefined;
  const price = firstItem?.price as Record<string, unknown> | undefined;
  const periodEnd = typeof raw.current_period_end === "number" ? new Date(raw.current_period_end * 1000).toISOString() : null;

  await admin.from("subscriptions").upsert({
    user_id: userId,
    stripe_subscription_id: subscription.id,
    stripe_customer_id: customerId,
    plan: metadata.plan || "pro",
    status: subscription.status,
    price_id: typeof price?.id === "string" ? price.id : null,
    current_period_end: periodEnd,
    cancel_at_period_end: Boolean(raw.cancel_at_period_end),
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return NextResponse.json({ message: "Webhook is not configured." }, { status: 503 });

  let event: Stripe.Event;
  try {
    event = stripeClient().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ message: "Invalid webhook signature." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const subscriptionId = stringValue(session.subscription);
    if (subscriptionId) await syncSubscription(await stripeClient().subscriptions.retrieve(subscriptionId), session.metadata?.user_id || session.client_reference_id);
  }
  if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    await syncSubscription(event.data.object as Stripe.Subscription);
  }
  return NextResponse.json({ received: true });
}
