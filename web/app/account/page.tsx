import Link from "next/link";
import { SaasHeader } from "@/app/components/SaasHeader";
import { stripeConfigured, supabaseConfigured } from "@/lib/config";
import { currentEntitlement } from "@/lib/entitlements";
import { AccountActions } from "./AccountActions";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const entitlement = await currentEntitlement();
  return (
    <main className="saas-page">
      <SaasHeader />
      <section className="account-layout">
        <div><span className="eyebrow">MEMBER ACCOUNT</span><h1>{entitlement.user ? "Your Foxymojo access." : "Sign in to continue."}</h1><p>{entitlement.user ? "Review your plan, billing access and research-data boundaries." : "A member account is required for cross-device watchlists and subscription features."}</p></div>
        {!supabaseConfigured ? <div className="setup-notice large"><strong>Administrator setup required</strong><p>Add the Supabase environment values and run the included database migration. The public research demo remains available while account features are disabled.</p></div> : !entitlement.user ? <div className="account-card"><h2>No active session</h2><p>Sign in or create an adult account to access subscriber features.</p><Link className="saas-primary" href="/login">Go to sign in</Link></div> : <div className="account-card"><div className="account-row"><span>Email</span><strong>{entitlement.user.email}</strong></div><div className="account-row"><span>Plan</span><strong>{entitlement.plan === "explorer" ? "Explorer" : "Pro"}</strong></div><div className="account-row"><span>Entitlement</span><strong className={entitlement.active ? "entitlement-active" : "entitlement-free"}>{entitlement.active ? "Active" : "Free access"}</strong></div><div className="account-row"><span>Trading capability</span><strong>Disabled</strong></div><AccountActions billingAvailable={stripeConfigured && entitlement.active} /></div>}
      </section>
    </main>
  );
}
