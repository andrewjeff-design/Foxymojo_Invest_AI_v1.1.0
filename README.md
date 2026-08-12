# Foxymojo Invest AI v1.1.0

Portable SaaS foundation for Foxymojo's Malaysia and U.S. equity-research application.

## Included

- `web/` — Vercel-ready Next.js 16 and TypeScript application.
- `services/moomoo-bridge/` — private FastAPI service for read-only Moomoo quotes, market state and adjusted daily history.
- `supabase/migrations/` — PostgreSQL schema, triggers and Row Level Security policies.
- `vendor/MMAPI4Python_10.9.6908.7z` — supplied Moomoo Python SDK archive.
- `DEPLOYMENT.md` — staged deployment and billing checklist.
- `SECURITY.md` — security controls and operating boundaries.
- `RELEASE_NOTES.md` — changes from v1.0.0.

## v1.1 SaaS capabilities

- Email/password account flow using Supabase SSR cookies.
- Adult eligibility and legal acceptance capture.
- Explorer and Pro entitlement model.
- Stripe Checkout for RM59 monthly or RM590 annual Pro plans.
- Fourteen-day card-required trial.
- Verified Stripe webhook provisioning.
- Stripe Customer Portal link.
- Cross-device watchlists protected by Row Level Security.
- Account, pricing, terms, privacy and research-disclaimer pages.
- Safe setup mode when payment or identity settings are absent.

## Product boundary

The package contains no brokerage login, balances, positions, deposits, order placement or live trading. Scores organise research evidence and do not predict returns or provide personalised financial advice.

Public paid launch must remain disabled until Foxymojo has written market-data redistribution permission and appropriate Malaysian regulatory/legal approval. Account ownership, billing activation and market-data agreements must be completed by an authorised adult company administrator.

## Local start

```bash
cd web
npm install
npm run dev
```

Without environment values the app runs in safe setup mode: the public research demonstration works, while sign-in, persistent subscriber data, Checkout and billing stay disabled.

Follow `DEPLOYMENT.md` for production.
