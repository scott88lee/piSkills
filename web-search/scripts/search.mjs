#!/usr/bin/env node
/**
 * web-search — zero-dependency web search & page fetching for pi.
 *
 * Backend: DuckDuckGo HTML (POST). No API key, no browser, no dependencies.
 * Requires Node >= 18 (built-in fetch).
 *
 * Usage:
 *   node search.mjs search <query> [options]     # web search (title/url/snippet)
 *   node search.mjs news <query> [options]       # recent news (freshness-filtered)
 *   node search.mjs fetch <url>                  # readable text of a page
 *
 * Options:
 *   --count N       max results (search/news; backend returns ~10)
 *   --df d|w|m|y    news freshness: day, week, month, year (default: w)
 *   --timeout MS    request timeout ms (default: 20000)
 *
 * Exit codes: 0 ok, 1 error.
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Headers that get past DuckDuckGo's bot check. Minimal header sets get a 202.
const DDG_HEADERS = {
  "User-Agent": UA,
  "Content-Type": "application/x-www-form-urlencoded",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://duckduckgo.com/",
  Origin: "https://duckduckgo.com",
};

const args = process.argv.slice(2);
const cmd = args[0];

function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

function help() {
  console.log(`Usage:
  search.mjs search <query> [--count N] [--timeout MS]   Web search
  search.mjs news <query> [--count N] [--df d|w|m|y]    Recent news (df default: w)
  search.mjs fetch <url>                                Readable text of a page`);
  process.exit(0);
}

if (!cmd || cmd === "-h" || cmd === "--help") help();

// ---- helpers ----------------------------------------------------------

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/g, " ");
}

function stripTags(s) {
  return s.replace(/<[^>]*>/g, "");
}

async function getText(url, { method = "GET", headers = {}, body } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), optTimeout);
  try {
    const res = await fetch(url, { method, headers, body, signal: controller.signal });
    const text = await res.text();
    return { status: res.status, text };
  } finally {
    clearTimeout(timeout);
  }
}

// DuckDuckGo wraps some result links as //duckduckgo.com/l/?uddg=<encoded>
function unwrapDdg(href) {
  try {
    const u = new URL(href.startsWith("//") ? "https:" + href : href);
    if (u.pathname.startsWith("/l/") || u.pathname === "/l/") {
      const real = u.searchParams.get("uddg");
      if (real) return decodeURIComponent(real);
    }
    return href;
  } catch {
    return href;
  }
}

// ---- options ----------------------------------------------------------

function getOpt(name, fallback) {
  const i = args.indexOf(`--${name}`);
  if (i !== -1 && args[i + 1] !== undefined) return args[i + 1];
  return fallback;
}

function getNum(name, fallback) {
  const raw = getOpt(name, String(fallback));
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) fail(`--${name} must be a positive number, got: ${raw}`);
  return n;
}

const optTimeout = getNum("timeout", 20000);
const optCount = Math.min(100, Math.max(1, getNum("count", 10)));

// ---- DDG search -------------------------------------------------------

async function ddgRequest(query, df) {
  return getText("https://html.duckduckgo.com/html/", {
    method: "POST",
    headers: DDG_HEADERS,
    body: new URLSearchParams({ q: query, b: "0", df: df || "", kl: "us-en" }).toString(),
  });
}

async function ddgSearch(query, { df } = {}) {
  // One retry: a 202 means the bot check tripped; wait briefly and retry.
  let { status, text } = await ddgRequest(query, df);
  if (status === 202) {
    await new Promise((r) => setTimeout(r, 1500));
    ({ status, text } = await ddgRequest(query, df));
  }
  if (status === 202) {
    fail("DuckDuckGo bot check blocked the request (HTTP 202). Retry in a few seconds.");
  }

  const titles = [...text.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)];
  const snippets = [...text.matchAll(/<a[^>]*class="result__snippet"[^>]*>(.*?)<\/a>/g)];
  const urls = [...text.matchAll(/<a[^>]*class="result__url"[^>]*>(.*?)<\/a>/g)];

  if (titles.length === 0) {
    if (/No results|anomaly|challenge|captcha/i.test(text)) {
      fail(`No results (or bot check) for: ${query} (HTTP ${status}).`);
    }
    fail(`No results parsed for: ${query} (HTTP ${status}).`);
  }

  return titles.slice(0, optCount).map((m, i) => ({
    title: decodeEntities(stripTags(m[2])).trim(),
    url: unwrapDdg(decodeEntities(m[1])),
    snippet: snippets[i] ? decodeEntities(stripTags(snippets[i][1])).trim() : "",
    displayUrl: urls[i] ? decodeEntities(stripTags(urls[i][1])).trim() : "",
  }));
}

function dfLabel(df) {
  return { d: "day", w: "week", m: "month", y: "year" }[df] || df;
}

// ---- commands ---------------------------------------------------------

switch (cmd) {
  case "search":
  case "news": {
    // Query = all non-flag args (flag values are skipped via the index check).
    const raw = args.slice(1);
    const q = raw
      .filter((a, i) => !(a.startsWith("--") || raw[i - 1]?.startsWith("--")))
      .join(" ");
    if (!q) fail("Missing query.\nRun with -h for help.");

    const isNews = cmd === "news";
    const df = isNews ? getOpt("df", "w") : undefined;

    const results = await ddgSearch(q, { df }).catch((e) => fail(e.message));
    console.log(`${isNews ? "Search (news)" : "Search (web)"}: ${q}`);
    console.log(`Source: duckduckgo.com${isNews ? ` | freshness: ${dfLabel(df)}` : ""} | ${results.length} results\n`);
    results.forEach((r, i) => {
      console.log(`${i + 1}. ${r.title}`);
      console.log(`   ${r.url}`);
      if (r.snippet) console.log(`   ${r.snippet.slice(0, 220)}${r.snippet.length > 220 ? "…" : ""}`);
      console.log();
    });
    break;
  }

  case "fetch": {
    const url = args[1];
    if (!url) fail("Missing URL.\nRun with -h for help.");
    if (!/^https?:\/\//i.test(url)) fail("URL must start with http:// or https://");

    const { status, text } = await getText(url, {
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
    });

    const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? decodeEntities(stripTags(titleMatch[1])).trim() : "(no <title>)";

    let body = text
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n")
      .trim();
    body = decodeEntities(body);
    if (body.length > 15000) body = body.slice(0, 15000) + "\n… [truncated]";

    console.log(`Title: ${title}`);
    console.log(`URL: ${url}`);
    console.log(`HTTP: ${status}\n`);
    console.log(body);
    break;
  }

  default:
    fail(`Unknown command: ${cmd}\nRun with -h for help.`);
}