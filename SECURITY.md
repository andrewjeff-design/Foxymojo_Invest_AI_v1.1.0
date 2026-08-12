# Security and operating boundary

## Implemented in v1.1

- Supabase session cookies handled through server-side helpers and Next.js Proxy.
- User data isolated with PostgreSQL Row Level Security.
- Server-only Supabase administrator key.
- Signature verification before Stripe webhook processing.
- Paid access derived from subscription records, not redirect URLs.
- Fixed approved market symbols and validated request bodies.
- Bridge token kept out of browser responses.
- Security headers, no framing, restrictive browser permissions and no framework banner.
- No brokerage account, balance, position, order or transaction endpoints.
- Safe fallback when identity, billing or market-data services are unconfigured.

## Secrets

Never commit `.env` files. Rotate any value that appears in a screenshot, message, build log or repository history. Use separate development, preview and production credentials. Restrict who can read production environment values.

## Data handling

The app stores account identity, legal acceptance, subscription status and watchlist symbols. It must not request or store Moomoo passwords, brokerage credentials, trading balances or payment-card details. Stripe hosts payment collection.

## Required production controls

- MFA for GitHub, Vercel, Supabase, Stripe, DNS and Moomoo administrators.
- Least-privilege team access and removal of departed users.
- Rate limits or an edge WAF on authentication, checkout, webhook and quote routes.
- Centralised logs with redaction and an incident-response procedure.
- Supabase backups and a tested restore procedure.
- Dependency and secret scanning in CI.
- Periodic RLS and webhook replay/idempotency review.
- Written market-data licence and legal/regulatory approval before paid public launch.

Report suspected security issues privately to the company security contact established before launch. Do not publish secrets or exploit details in a public issue.
