"use client";

import { useState } from "react";
import Link from "next/link";

export function PricingActions({ configured }: { configured: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  async function checkout(interval: "monthly" | "annual") {
    setBusy(interval);
    setStatus("");
    try {
      const response = await fetch("/api/stripe/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ interval }) });
      const payload = await response.json() as { url?: string; message?: string };
      if (response.status === 401) return window.location.assign("/login?next=/pricing");
      if (!response.ok || !payload.url) throw new Error(payload.message || "Checkout is unavailable.");
      window.location.assign(payload.url);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Checkout is unavailable.");
      setBusy(null);
    }
  }

  return (
    <>
      <article className="price-card"><span className="plan-label">EXPLORER</span><h2>Free</h2><p className="price"><strong>RM0</strong><span>/month</span></p><ul><li>Educational research dashboard</li><li>Synthetic demonstration data</li><li>Device-local watchlist</li><li>Transparent score methodology</li></ul><Link className="saas-secondary" href="/">Open research</Link></article>
      <article className="price-card featured"><span className="plan-label">PRO</span><h2>Monthly</h2><p className="price"><strong>RM59</strong><span>/month</span></p><div className="trial-pill">14-day trial · card required</div><ul><li>Persistent cross-device watchlists</li><li>Eligible live research feeds</li><li>AI Coach and Model Lab</li><li>Subscriber account and billing portal</li></ul><button className="saas-primary" disabled={!configured || Boolean(busy)} onClick={() => checkout("monthly")} type="button">{busy === "monthly" ? "Opening checkout…" : "Start monthly trial"}</button></article>
      <article className="price-card"><span className="plan-label">PRO</span><h2>Annual</h2><p className="price"><strong>RM590</strong><span>/year</span></p><div className="trial-pill">Two months equivalent saved</div><ul><li>Everything in Pro Monthly</li><li>One annual invoice</li><li>Customer billing portal</li><li>Cancel renewal from account</li></ul><button className="saas-secondary" disabled={!configured || Boolean(busy)} onClick={() => checkout("annual")} type="button">{busy === "annual" ? "Opening checkout…" : "Choose annual"}</button></article>
      {!configured && <p className="pricing-status">Checkout is in safe setup mode until Supabase and Stripe test credentials are configured.</p>}
      {status && <p className="pricing-status" role="status">{status}</p>}
    </>
  );
}
