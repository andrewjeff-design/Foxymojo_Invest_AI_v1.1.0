import { NextRequest, NextResponse } from "next/server";
import { currentEntitlement } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

type Market = "MY" | "US";
type RuntimeEnv = { MOOMOO_BRIDGE_TOKEN?: string; MOOMOO_BRIDGE_URL?: string };

const ALLOWED_CODES: Record<Market, Set<string>> = {
  MY: new Set(["MY.5347", "MY.1155", "MY.0166", "MY.5288"]),
  US: new Set(["US.MSFT", "US.COST", "US.NVDA", "US.DIS"]),
};

function json(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function isInstrument(value: unknown, market: Market) {
  if (!value || typeof value !== "object") return false;
  const instrument = value as Record<string, unknown>;
  return (
    typeof instrument.code === "string" &&
    ALLOWED_CODES[market].has(instrument.code) &&
    typeof instrument.ticker === "string" &&
    typeof instrument.name === "string" &&
    typeof instrument.lastPrice === "number" &&
    Number.isFinite(instrument.lastPrice) &&
    typeof instrument.score === "number" &&
    instrument.score >= 0 &&
    instrument.score <= 100 &&
    Array.isArray(instrument.factors) &&
    Array.isArray(instrument.history) &&
    Array.isArray(instrument.risks)
  );
}

export async function GET(request: NextRequest) {
  const marketParam = request.nextUrl.searchParams.get("market");
  if (marketParam !== "MY" && marketParam !== "US") {
    return json({ status: "invalid_request", message: "Market must be MY or US." }, 400);
  }
  const market: Market = marketParam;
  const runtimeEnv = process.env as RuntimeEnv;
  const bridgeUrl = runtimeEnv.MOOMOO_BRIDGE_URL?.trim();
  const bridgeToken = runtimeEnv.MOOMOO_BRIDGE_TOKEN?.trim();
  if (!bridgeUrl || !bridgeToken) {
    return json({ status: "unconfigured", market, message: "The Moomoo research bridge is ready in code but the secured OpenD host is not configured." }, 503);
  }

  const entitlement = await currentEntitlement();
  if (!entitlement.active) {
    return json({ status: "subscription_required", market, message: "Live research data is available to an active Pro trial or subscription. Synthetic research remains available." }, 403);
  }

  let endpoint: URL;
  try {
    endpoint = new URL("v1/research", bridgeUrl.endsWith("/") ? bridgeUrl : `${bridgeUrl}/`);
    if (endpoint.protocol !== "https:") throw new Error("HTTPS required");
    endpoint.searchParams.set("market", market);
  } catch {
    return json({ status: "configuration_error", market, message: "The research bridge address is invalid." }, 503);
  }

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json", Authorization: `Bearer ${bridgeToken}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      return json({ status: "unavailable", market, message: "The secured Moomoo bridge did not return an authorised research response." }, 502);
    }
    const payload = (await response.json()) as Record<string, unknown>;
    const instruments = Array.isArray(payload.instruments)
      ? payload.instruments.filter((instrument) => isInstrument(instrument, market))
      : [];
    if (instruments.length === 0) {
      return json({ status: "unavailable", market, message: "No validated instruments were returned by the research bridge." }, 502);
    }
    return json({
      status: "connected",
      market,
      provider: "Moomoo OpenAPI",
      receivedAt: typeof payload.receivedAt === "string" ? payload.receivedAt : new Date().toISOString(),
      modelVersion: typeof payload.modelVersion === "string" ? payload.modelVersion : "Market-data baseline v1.0",
      dataCompleteness: typeof payload.dataCompleteness === "string" ? payload.dataCompleteness : "partial",
      instruments,
      warnings: Array.isArray(payload.warnings) ? payload.warnings.filter((item): item is string => typeof item === "string").slice(0, 8) : [],
    }, 200);
  } catch {
    return json({ status: "unavailable", market, message: "The Moomoo research bridge could not be reached. Verified synthetic data remains active." }, 502);
  }
}
