import Link from "next/link";

export function SaasHeader() {
  return (
    <header className="saas-header">
      <Link className="saas-brand" href="/"><span>FOXYMOJO</span><strong>INVEST AI</strong></Link>
      <nav aria-label="Account navigation">
        <Link href="/">Research</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/account">Account</Link>
        <Link className="saas-header-cta" href="/login">Sign in</Link>
      </nav>
    </header>
  );
}
