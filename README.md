# piSkills

A collection of skills and extensions for [pi](https://github.com/badlogic/pi-mono) (the coding agent).

Each top-level skill directory (e.g. `web-browse/`) is self-contained.
`extensions/` holds pi **extensions** — executable behaviour rather than instructions.

## Skills

| Skill | Description |
| --- | --- |
| [web-search](./web-search) | Search the live web via DuckDuckGo (no API key, no browser): ranked results with title/URL/snippet, freshness-filtered news mode, plus a plain-HTTP page fetcher. Zero dependencies; prefer for search/discovery |
| [web-browse](./web-browse) | Render JS-heavy pages in Chrome (headless or visible, CDP) and extract text, HTML, links, screenshots, or PDFs; supports clicking, typing, JS evaluation, and a persistent visible browser for human login; screenshots are viewable by the agent (multimodal) |
| [teachme](./teachme) | Structured Socratic tutoring when you explicitly ask to be taught, quizzed, or drilled to mastery: diagnostic placement, a skill map with levels 0–5, strict level rules, spaced review, final assessment. Not for one-off "explain X" questions |

## Extensions

| Extension | Description |
| --- | --- |
| [sudo-confirm](./extensions/sudo-confirm) | Blocks any bash command containing `sudo` until you confirm it in the terminal; fails closed in non-interactive modes. Includes the matching passwordless-sudo setup and example `models.json` / `settings.json` for reproducing a pi setup on a new machine |

## Install

```bash
git clone https://github.com/scott88lee/piSkills

# skills -> ~/.agents/skills/
cp -r piSkills/web-search ~/.agents/skills/
cp -r piSkills/web-browse ~/.agents/skills/
cp -r piSkills/teachme ~/.agents/skills/

# extension -> ~/.pi/agent/extensions/
mkdir -p ~/.pi/agent/extensions
cp piSkills/extensions/sudo-confirm/sudo-confirm.ts ~/.pi/agent/extensions/
```

Skills are picked up automatically by pi (and other agents that read `~/.agents/skills/`).
Extensions load from `~/.pi/agent/extensions/` on pi startup; restart pi or run
`/reload` after adding one.

## Requirements

- **web-search**: Node >= 18 (built-in `fetch`). No npm dependencies, no browser, no API key.
- **web-browse**: system Chrome/Chromium + Node >= 22. No npm dependencies.
- **sudo-confirm**: none. pi compiles the TypeScript for you.
- **teachme**: none. Instructions only, no scripts.

## Verify

```bash
# web-search
node ~/.agents/skills/web-search/scripts/search.mjs search "pi coding agent"
node ~/.agents/skills/web-search/scripts/search.mjs news "open source ai" --df d
node ~/.agents/skills/web-search/scripts/search.mjs fetch https://pi.dev

# web-browse
node ~/.agents/skills/web-browse/scripts/browse.mjs text https://example.com

# sudo-confirm — ask pi to run `sudo id`; it should prompt for confirmation first

# teachme — force-load it directly
#   /skill:teachme recursion
```
