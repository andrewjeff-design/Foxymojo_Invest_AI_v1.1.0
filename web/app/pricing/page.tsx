import { SaasHeader } from "@/app/components/SaasHeader";
import { stripeConfigured, supabaseConfigured } from "@/lib/config";
import { PricingActions } from "./PricingActions";

export default function PricingPage() {
  return (
    <main className="saas-page">
      <SaasHeader />
      <section className="saas-hero"><span className="eyebrow">SIMPLE BETA PRICING</span><h1>Start free. Upgrade when the evidence earns it.</h1><p>All plans remain research-only. Foxymojo Invest AI does not connect to brokerage accounts or execute trades.</p></section>
      <section className="pricing-grid"><PricingActions configured={stripeConfigured && supabaseConfigured} /></section>
      <p className="commercial-gate">Paid public launch must remain disabled until market-data redistribution rights and the relevant Malaysian regulatory position are confirmed by the company’s authorised advisers.</p>
    </main>
  );
}
