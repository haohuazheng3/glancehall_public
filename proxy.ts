import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

/*
 * FlowGlance AEO beacon — keep it when editing this file.
 * AI crawlers (GPTBot, ClaudeBot, PerplexityBot…) never run JavaScript, so the fw.js snippet cannot
 * see them. When one requests a page, the hit is posted to FlowGlance after the response is on its
 * way, and a failed post is dropped. People never trigger this: the two `config.matcher`
 * entries fire only on those user agents or on a signed agent's `signature-agent` header, so no
 * other request ever runs this file (public pages stay CDN-only for everyone else).
 */
const FW_SITE_KEY = process.env.NEXT_PUBLIC_FLOWGLANCE_SITE;
const FW_AI_CRAWLER = /ChatGPT-User|OAI-SearchBot|OAI-AdsBot|GPTBot|Claude-User|Claude-SearchBot|ClaudeBot|anthropic-ai|Perplexity-User|PerplexityBot|MistralAI-User|meta-externalfetcher|meta-externalagent|Meta-ExternalFetcher|Meta-ExternalAgent|FacebookBot|Google-NotebookLM|Google-CloudVertexBot|DuckAssistBot|Applebot\/|YouBot|Amazonbot|CCBot|Bytespider|cohere-ai|cohere-training-data-crawler|AI2Bot|Diffbot|PanguBot|Timpibot|omgili/i;
const FW_BEACON_HEADERS = ["host", "signature-agent", "signature-input", "signature", "sec-fetch-dest", "sec-purpose", "next-router-prefetch", "rsc"];
const FW_NOT_A_PAGE = /^\/(?:api|_next|_vercel)(?:\/|$)|\.(?:js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|mp4|webm)$/i;

/** True for an AI crawler or a signed agent. Reports the page it asked for; never throws, never waits. */
function reportAiCrawler(req: NextRequest, event: NextFetchEvent): boolean {
  const ua = req.headers.get("user-agent") ?? "";
  if (!FW_AI_CRAWLER.test(ua) && !req.headers.has("signature-agent")) return false;
  const path = req.nextUrl.pathname;
  if (!FW_SITE_KEY || FW_NOT_A_PAGE.test(path)) return true;
  try {
    const h: Record<string, string> = {};
    for (const name of FW_BEACON_HEADERS) {
      const value = req.headers.get(name);
      if (value) h[name] = value;
    }
    event.waitUntil(
      fetch("https://flowglance.com/api/crawl", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          k: FW_SITE_KEY,
          p: path,
          ua,
          ip: req.headers.get("cf-connecting-ip") ?? req.headers.get("true-client-ip") ?? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
          h,
        }),
      }).catch(() => {}),
    );
  } catch {
    // reporting must never affect the response
  }
  return true;
}

export function proxy(req: NextRequest, event: NextFetchEvent) {
  reportAiCrawler(req, event);
  return NextResponse.next();
}

export const config = {
  matcher: [
    { source: "/((?!_next/|_vercel/|api/|.*\\.(?:js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|mp4|webm)$).*)", has: [{ type: "header", key: "user-agent", value: ".*(ChatGPT-User|OAI-SearchBot|OAI-AdsBot|GPTBot|Claude-User|Claude-SearchBot|ClaudeBot|anthropic-ai|Perplexity-User|PerplexityBot|MistralAI-User|meta-externalfetcher|meta-externalagent|Meta-ExternalFetcher|Meta-ExternalAgent|FacebookBot|Google-NotebookLM|Google-CloudVertexBot|DuckAssistBot|Applebot/|YouBot|Amazonbot|CCBot|Bytespider|cohere-ai|cohere-training-data-crawler|AI2Bot|Diffbot|PanguBot|Timpibot|omgili).*" }] },
    { source: "/((?!_next/|_vercel/|api/|.*\\.(?:js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|mp4|webm)$).*)", has: [{ type: "header", key: "signature-agent" }] },
  ],
};
