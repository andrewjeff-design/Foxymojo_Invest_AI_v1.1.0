import { SaasHeader } from "@/app/components/SaasHeader";
import { supabaseConfigured } from "@/lib/config";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="saas-page">
      <SaasHeader />
      <div className="auth-layout">
        <section className="auth-copy"><span className="eyebrow">SECURE MEMBER ACCESS</span><h1>Your research follows you.</h1><p>Sign in to sync watchlists, view subscription status and access eligible Pro research tools across devices.</p><ul><li>Server-verified sessions</li><li>User-owned records protected by Row Level Security</li><li>No brokerage password, balance, position or order access</li></ul></section>
        <LoginForm configured={supabaseConfigured} />
      </div>
    </main>
  );
}
