# Foxymojo Invest AI v1.1 deployment guide

## Recommended order

1. Deploy the research website in safe setup mode.
2. Create Supabase and apply the included database migration.
3. Enable and test account creation.
4. Configure Stripe in test mode and verify webhooks.
5. Connect the private read-only Moomoo bridge.
6. Complete market-data and regulatory approvals.
7. Only then consider a controlled paid launch.

## 1. Private Git repository

Extract the ZIP and upload its contents to a private repository. The repository root must show `web`, `services`, `supabase`, `vendor`, `README.md`, `DEPLOYMENT.md` and `SECURITY.md`. Never commit `.env`, `.env.local`, API tokens, Stripe secret keys, Supabase service-role keys or brokerage credentials.

## 2. First Vercel deployment

Import the repository into Vercel and use:

| Setting | Value |
|---|---|
| Framework | Next.js |
| Root Directory | `web` |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | Next.js default |

Deploy with no environment values first. Research will use labelled synthetic data and paid/account controls will remain disabled.

## 3. Supabase

An authorised adult company administrator should:

1. Create a Supabase project in the intended production region.
2. Open the SQL editor and run `supabase/migrations/202608110001_saas_foundation.sql`.
3. In Authentication, enable email/password and require email confirmation.
4. Add the deployed origin and `/auth/callback` URL to the allowed redirect URLs.
5. Copy the project URL, publishable key and service-role key.
6. Store them in Vercel environment settings, never in the repository.

Required values:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY
NEXT_PUBLIC_APP_URL
```

The service-role key is server-only. Never prefix it with `NEXT_PUBLIC`.

## 4. Stripe test subscriptions

Keep Stripe in test mode until the company approves commercial launch.

1. Create a `Foxymojo Invest AI Pro` product.
2. Create recurring MYR prices for RM59 monthly and RM590 annually.
3. Configure the Customer Portal for payment methods, invoices and cancellation.
4. Register this webhook endpoint:

```text
https://YOUR_DOMAIN/api/stripe/webhook
```

5. Subscribe to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`.
6. Add the following server-only Vercel values:

```text
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
STRIPE_PRO_MONTHLY_PRICE_ID
STRIPE_PRO_ANNUAL_PRICE_ID
```

The success page does not grant access. Pro entitlements come from signature-verified webhook events written to the `subscriptions` table.

## 5. Private Moomoo research bridge

Run OpenD and `services/moomoo-bridge` on a secured, always-on host administered by an authorised adult. Confirm the account has the required Malaysia and U.S. quotation rights.

```bash
cd services/moomoo-bridge
python -m venv .venv
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
uvicorn app.main:app --host 127.0.0.1 --port 8788
```

Keep OpenD port `11111` on loopback or a private network. Publish only the FastAPI bridge through authenticated HTTPS. Add to Vercel:

```text
MOOMOO_BRIDGE_URL
MOOMOO_BRIDGE_TOKEN
```

The bridge exposes only the fixed MY/U.S. research universe and contains no account, balance, position or order routes.

## 6. Domain and checks

Add `invest.foxymojo.co` in Vercel and apply the DNS record it provides. Then verify:

- Anonymous research loads in Explorer mode.
- Sign-up requires adult and legal confirmation.
- Email confirmation returns to `/account`.
- One user cannot read another user's watchlist.
- Stripe test Checkout creates a trial.
- A valid webhook activates Pro; an invalid signature does not.
- Customer Portal returns to `/account`.
- Removing Stripe settings disables billing safely.
- Removing bridge settings restores labelled synthetic data.

## Launch gates

Do not enable live paid public access until:

- Moomoo or the relevant provider gives written commercial redistribution permission.
- Malaysian legal/regulatory counsel approves the product position and public content.
- Final Terms, Privacy Policy, PDPA process and support contacts are approved.
- Production Stripe ownership and payout details belong to the authorised company.
- A security review and backup/incident-response test are complete.

## Rollback

Remove Stripe settings to stop new Checkout sessions, remove bridge settings to force synthetic research, rotate affected secrets, and redeploy the last known-good commit. Subscription records remain in Supabase for reconciliation.
