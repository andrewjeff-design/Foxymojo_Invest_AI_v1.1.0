import { NextResponse } from "next/server";
import { appOrigin, stripeConfigured, supabaseConfigured } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { priceFor, stripeClient } from "@/lib/stripe";

export async function POST(request: Request) {
  if (!stripeConfigured || !supabaseConfigured) return NextResponse.json({ message: "Checkout is awaiting administrator configuration." }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ message: "Sign in required." }, { status: 401 });
  if (user.user_metadata?.adult_confirmed !== true) return NextResponse.json({ message: "Adult eligibility confirmation is required." }, { status: 403 });
  const body = await request.json().catch(() => null) as { interval?: string } | null;
  if (!body || (body.interval !== "monthly" && body.interval !== "annual")) return NextResponse.json({ message: "Invalid billing interval." }, { status: 400 });

  const stripe = stripeClient();
  const { data: profile } = await supabase.from("profiles").select("stripe_customer_id").eq("id", user.id).maybeSingle();
  let customerId = profile?.stripe_customer_id as string | null;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: user.email, metadata: { supabase_user_id: user.id } });
    customerId = customer.id;
    await supabase.from("profiles").update({ stripe_customer_id: customerId }).eq("id", user.id);
  }

  const origin = appOrigin(new URL(request.url).origin);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: user.id,
    line_items: [{ price: priceFor(body.interval), quantity: 1 }],
    subscription_data: { trial_period_days: 14, metadata: { user_id: user.id, plan: "pro" } },
    metadata: { user_id: user.id, plan: "pro", interval: body.interval },
    success_url: `${origin}/account?checkout=success`,
    cancel_url: `${origin}/pricing?checkout=cancelled`,
    allow_promotion_codes: true,
    billing_address_collection: "auto",
  });
  return NextResponse.json({ url: session.url });
}
