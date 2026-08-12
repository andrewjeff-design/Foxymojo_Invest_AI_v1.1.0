import { NextResponse } from "next/server";
import { currentEntitlement } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

export async function GET() {
  const entitlement = await currentEntitlement();
  return NextResponse.json({
    authenticated: Boolean(entitlement.user),
    plan: entitlement.plan,
    pro: entitlement.active,
  });
}
