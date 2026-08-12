"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ configured }: { configured: boolean }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adult, setAdult] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!configured) return setStatus("Authentication is awaiting administrator configuration.");
    if (mode === "signup" && !adult) return setStatus("You must confirm that you are 18 or older and accept the legal terms.");
    setBusy(true);
    setStatus("");
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/account`,
            data: { adult_confirmed: true, legal_version: "2026-08-11" },
          },
        });
        if (error) throw error;
        setStatus("Check your email to confirm the account, then return to sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign("/account");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card">
      <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
        <button className={mode === "signin" ? "active" : ""} onClick={() => setMode("signin")} type="button">Sign in</button>
        <button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")} type="button">Create account</button>
      </div>
      <form onSubmit={submit}>
        <label>Email<input autoComplete="email" disabled={!configured || busy} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
        <label>Password<input autoComplete={mode === "signin" ? "current-password" : "new-password"} disabled={!configured || busy} minLength={10} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
        {mode === "signup" && <label className="legal-check"><input checked={adult} disabled={!configured || busy} onChange={(event) => setAdult(event.target.checked)} type="checkbox" /><span>I confirm I am at least 18 and accept the <Link href="/legal/terms">Terms</Link>, <Link href="/legal/privacy">Privacy Policy</Link> and <Link href="/legal/disclaimer">Research Disclaimer</Link>.</span></label>}
        <button className="saas-primary" disabled={!configured || busy} type="submit">{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
      </form>
      {!configured && <div className="setup-notice"><strong>Safe setup mode</strong><p>The interface is ready, but sign-in stays disabled until an authorised administrator adds the Supabase environment values.</p></div>}
      {status && <p className="form-status" role="status">{status}</p>}
    </section>
  );
}
