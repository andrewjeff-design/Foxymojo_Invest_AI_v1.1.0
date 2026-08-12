"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function AccountActions({ billingAvailable }: { billingAvailable: boolean }) {
  const [status, setStatus] = useState("");

  async function openPortal() {
    setStatus("Opening billing portal…");
    const response = await fetch("/api/stripe/portal", { method: "POST" });
    const payload = await response.json() as { url?: string; message?: string };
    if (response.ok && payload.url) return window.location.assign(payload.url);
    setStatus(payload.message || "Billing portal is unavailable.");
  }

  async function signOut() {
    await createClient().auth.signOut();
    window.location.assign("/");
  }

  return (
    <div className="account-actions">
      <button className="saas-primary" disabled={!billingAvailable} onClick={openPortal} type="button">Manage billing</button>
      <button className="saas-secondary" onClick={signOut} type="button">Sign out</button>
      {status && <p role="status">{status}</p>}
    </div>
  );
}
