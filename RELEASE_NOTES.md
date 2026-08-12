# Release notes — v1.1.0

## Added

- Supabase account and session foundation.
- Database migration with profiles, subscriptions, watchlists, legal acceptances and audit events.
- Row Level Security policies for user-owned data.
- Persistent signed-in watchlists with device-local fallback.
- Explorer/Pro entitlement endpoint and Pro UI gates.
- Stripe monthly and annual Checkout with a 14-day trial.
- Signature-verified subscription webhooks and Customer Portal.
- Pricing, login, account, Terms, Privacy and Research Disclaimer pages.
- Safe setup mode for deployments without secrets.

## Retained

- Malaysia and U.S. research views.
- Read-only Moomoo quote/history bridge and synthetic fallback.
- Explainable deterministic scoring, AI Coach and Model Lab.
- No brokerage account or trading capability.

## Operator action required

The package is code-complete but external services are intentionally unconfigured. An authorised adult company administrator must create the accounts, apply the migration, add environment values, run Stripe test-mode verification and obtain the required data/regulatory approvals.
