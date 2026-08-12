import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/config";

const APPROVED_SYMBOLS = new Set(["MY.5347", "MY.1155", "MY.0166", "MY.5288", "US.MSFT", "US.COST", "US.NVDA", "US.DIS"]);

async function authenticatedClient() {
  if (!supabaseConfigured) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

export async function GET() {
  const auth = await authenticatedClient();
  if (!auth) return NextResponse.json({ message: "Sign in required." }, { status: 401 });
  const { data, error } = await auth.supabase.from("watchlists").select("symbol").eq("user_id", auth.user.id).order("created_at");
  if (error) return NextResponse.json({ message: "Watchlist could not be loaded." }, { status: 503 });
  return NextResponse.json({ symbols: data.map((item) => item.symbol) });
}

export async function PUT(request: Request) {
  const auth = await authenticatedClient();
  if (!auth) return NextResponse.json({ message: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null) as { symbols?: unknown } | null;
  if (!body || !Array.isArray(body.symbols) || body.symbols.length > 50 || !body.symbols.every((symbol) => typeof symbol === "string" && APPROVED_SYMBOLS.has(symbol))) {
    return NextResponse.json({ message: "Invalid watchlist." }, { status: 400 });
  }
  const symbols = [...new Set(body.symbols)];
  const { error: deleteError } = await auth.supabase.from("watchlists").delete().eq("user_id", auth.user.id);
  if (deleteError) return NextResponse.json({ message: "Watchlist could not be updated." }, { status: 503 });
  if (symbols.length) {
    const { error } = await auth.supabase.from("watchlists").insert(symbols.map((symbol) => ({ user_id: auth.user.id, symbol, market: symbol.startsWith("MY.") ? "MY" : "US" })));
    if (error) return NextResponse.json({ message: "Watchlist could not be updated." }, { status: 503 });
  }
  return NextResponse.json({ symbols });
}
