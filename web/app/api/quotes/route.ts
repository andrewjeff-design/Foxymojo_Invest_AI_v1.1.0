import { NextRequest, NextResponse } from "next/server";
import { currentEntitlement } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

type Market = "MY" | "US";

type RuntimeEnv = {
  MOOMOO_BRIDGE_TOKEN?: string;
  MOOMOO_BRIDGE_URL?: string;
};

type BridgeQuote = {
  changePercent: number;
  code: string;
  lastPrice: number;
  name: string;
  previousClose: number;
  sourceTime: string | null;
};

const ALLOWED_CODES: Record<Market, Set<string>> = {
  MY: new Set(["MY.5347", "MY.1155", "MY.0166", "MY.5288"]),
  US: new Set(["US.MSFT", "US.COST", "US.NVDA", "US.DIS"]),
};

function noStoreJson(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function isBridgeQuote(value: unknown): value is BridgeQuote {
  if (!value || typeof value !== "object") return false;
  const quote = value as Record<string, unknown>;
  return (
    typeof quote.code === "string" &&
    typeof quote.name === "string" &&
    typeof quote.lastPrice === "number" &&
    Number.isFinite(quote.lastPrice) &&
    typeof quote.previousClose === "number" &&
    Number.isFinite(quote.previousClose) &&
    typeof quote.changePercent === "number" &&
    Number.isFinite(quote.changePercent) &&
    (typeof quote.sourceTime === "string" || quote.sourceTime === null)
  );
}

export async function GET(request: NextRequest) {
  const marketParam = request.nextUrl.searchParams.get("market");
  if (marketParam !== "MY" && marketParam !== "US") {
    return noStoreJson({ status: "invalid_request", message: "Market must be MY or US." }, 400);
  }

  const market: Market = marketParam;
  const runtimeEnv = process.env as RuntimeEnv;
  const bridgeUrl = runtimeEnv.MOOMOO_BRIDGE_URL?.trim();
  const bridgeToken = runtimeEnv.MOOMOO_BRIDGE_TOKEN?.trim();

  if (!bridgeUrl || !bridgeToken) {
    return noStoreJson(
      {
        status: "unconfigured",
        market,
        message: "The Moomoo quote bridge is ready in code but has not been configured by an authorised administrator.",
      },
      503,
    );
  }

  const entitlement = await currentEntitlement();
  if (!entitlement.active) {
    return noStoreJson({ status: "subscription_required", market, message: "Live quotes require an active Pro trial or subscription." }, 403);
  }

  let endpoint: URL;
  try {
    endpoint = new URL("v1/quotes", bridgeUrl.endsWith("/") ? bridgeUrl : `${bridgeUrl}/`);
    if (endpoint.protocol !== "https:") throw new Error("HTTPS required");
    endpoint.searchParams.set("market", market);
  } catch {
    return noStoreJson({ status: "configuration_error", market, message: "The quote bridge address is invalid." }, 503);
  }

  try {
    const response = await fetch(endpoint, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${bridgeToken}`,
      },
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      return noStoreJson(
        { status: "unavailable", market, message: "The quote bridge did not return an authorised response." },
        502,
      );
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const rawQuotes = Array.isArray(payload.quotes) ? payload.quotes : [];
    const quotes = rawQuotes
      .filter(isBridgeQuote)
      .filter((quote) => ALLOWED_CODES[market].has(quote.code));

    if (quotes.length === 0) {
      return noStoreJson({ status: "unavailable", market, message: "No authorised quotes were returned." }, 502);
    }

    return noStoreJson(
      {
        status: "connected",
        market,
        provider: "Moomoo OpenAPI",
        receivedAt: typeof payload.receivedAt === "string" ? payload.receivedAt : new Date().toISOString(),
        quoteMode: typeof payload.quoteMode === "string" ? payload.quoteMode : "account-entitled",
        quotes,
      },
      200,
    );
  } catch {
    return noStoreJson(
      { status: "unavailable", market, message: "The quote bridge could not be reached. Synthetic data remains active." },
      502,
    );
  }
}
