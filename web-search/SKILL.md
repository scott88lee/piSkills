---
name: web-search
description: Search the live web via DuckDuckGo for current information — news, docs, releases, prices, events, anything after your knowledge cutoff. Returns ranked results (title, URL, snippet) plus a lightweight page fetcher to read a result's full text. Zero dependencies, no browser needed. Prefer this over web-browse for search/discovery; use web-browse only when a page needs JavaScript, login, or screenshots.
---

# Web search

Lightweight web search without a browser: DuckDuckGo-backed queries (no API key) and a plain-HTTP page fetcher. Run the script relative to this skill directory:

```bash
node scripts/search.mjs search "query terms"   # web results: title, url, snippet
node scripts/search.mjs news "query terms"     # freshness-filtered results (default: past week)
node scripts/search.mjs fetch <url>            # readable text of one page
```

## Workflow

1. **Search first**: `search "<query>"` — up to 10 results with title, URL, and snippet.
2. **Read what matters**: run `fetch <url>` on the 1–3 most promising results to get the full text before answering. Don't answer from snippets alone when the question needs detail.
3. **Refine**: if results are off-target, re-run with different terms (add/remove keywords, quote phrases). Narrow with `| grep -i keyword`.
4. **For recent events**, prefer `news` — it restricts results to the `--df` window (day/week/month/year, default week).

## Notes

- Backend is DuckDuckGo's HTML endpoint via POST; no API key, no npm install, no Chrome. Returns ~10 results per request, so `--count` above 10 adds nothing.
- `fetch` is a no-JavaScript text extractor (output truncated at 15,000 chars): it works for static pages (docs, blogs, news articles). If `fetch` output looks like a loading shell or is empty, the page is JavaScript-rendered — that's when to fall back to the **web-browse** skill.
- DuckDuckGo may trip its bot check (`HTTP 202`). The script retries once automatically; if it still fails, wait ~30s and retry with rephrased terms.
- Options: `--timeout <ms>` (default 20000), `--count <n>` (default 10), `--df d|w|m|y` (news freshness, default `w`), `-h`.

## When NOT to use

- Page requires login, clicking, or JS rendering → web-browse skill.
- You need a screenshot → web-browse skill.
- Local files or code in the workspace → use read/grep tools directly.