import { createClient } from "@supabase/supabase-js";
import { ConfigurationError, supabaseConfigured } from "@/lib/config";

export function createAdminClient() {
  if (!supabaseConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new ConfigurationError("Supabase administrator access");
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
