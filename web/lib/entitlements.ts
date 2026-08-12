import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/config";

export type Plan = "explorer" | "pro" | "team";

export async function currentEntitlement(): Promise<{ user: User | null; plan: Plan; active: boolean }> {
  if (!supabaseConfigured) return { user: null, plan: "explorer", active: false };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, plan: "explorer", active: false };

  const { data } = await supabase
    .from("subscriptions")
    .select("plan,status,current_period_end")
    .eq("user_id", user.id)
    .maybeSingle();

  const activeStatuses = new Set(["trialing", "active"]);
  const active = Boolean(data && activeStatuses.has(data.status));
  return { user, plan: active ? ((data?.plan as Plan) || "pro") : "explorer", active };
}

export async function requireUser() {
  const entitlement = await currentEntitlement();
  if (!entitlement.user) return null;
  return entitlement;
}
