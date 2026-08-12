export const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

export const stripeConfigured = Boolean(
  process.env.STRIPE_SECRET_KEY &&
  process.env.STRIPE_WEBHOOK_SECRET &&
  process.env.STRIPE_PRO_MONTHLY_PRICE_ID &&
  process.env.STRIPE_PRO_ANNUAL_PRICE_ID,
);

export class ConfigurationError extends Error {
  constructor(service: string) {
    super(`${service} is not configured.`);
    this.name = "ConfigurationError";
  }
}

export function appOrigin(fallback?: string) {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || fallback || "http://localhost:3000";
}
