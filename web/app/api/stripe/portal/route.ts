import { NextResponse } from "next/server";
import { appOrigin, stripeConfigured, supabaseConfigured } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { stripeClient } from "@/lib/stripe";

export async function POST(request: Request) {
  if (!stripeConfigured || !supabaseConfigured) return NextResponse.json({ message: "Billing is awaiting administrator configuration." }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ message: "Sign in required." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("stripe_customer_id").eq("id", user.id).maybeSingle();
  if (!profile?.stripe_customer_id) return NextResponse.json({ message: "No Stripe customer is linked to this account." }, { status: 404 });
  const session = await stripeClient().billingPortal.sessions.create({ customer: profile.stripe_customer_id, return_url: `${appOrigin(new URL(request.url).origin)}/account` });
  return NextResponse.json({ url: session.url });
}
