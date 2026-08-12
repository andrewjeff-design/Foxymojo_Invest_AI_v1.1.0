import Link from "next/link";
import { SaasHeader } from "@/app/components/SaasHeader";

export function LegalDocument({ title, summary, children }: { title: string; summary: string; children: React.ReactNode }) {
  return <main className="saas-page"><SaasHeader /><article className="legal-document"><span className="eyebrow">DRAFT FOR PROFESSIONAL REVIEW · VERSION 2026-08-11</span><h1>{title}</h1><p className="legal-summary">{summary}</p>{children}<div className="legal-links"><Link href="/legal/terms">Terms</Link><Link href="/legal/privacy">Privacy</Link><Link href="/legal/disclaimer">Research disclaimer</Link></div></article></main>;
}
