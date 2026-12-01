# Task brief: "My config" view (display only)

Status: **open**, for Codex. Written by Claude for the repo owner, who wants this page.
Read [AGENTS.md](../../AGENTS.md), [docs/DESIGN.md](../DESIGN.md) and [docs/ASSETS.md](../ASSETS.md)
first. Ask in the PR if something here is unclear; don't guess a new design.

## Goal

A new page that shows **the user's own Clash / mihomo config** as a Meow map: cats (proxies),
baskets (proxy groups), rule gates, and where a few websites would go.

It is **display only**. The user opens their `config.yaml` *in the browser*; the page parses it
in memory and draws it. Nothing is sent anywhere, nothing is written, and the user's network,
proxy settings and mihomo core are never touched.

## Hard rules: privacy and network

1. **No network from this page.** No `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or
   `navigator.sendBeacon`; no `<img>`, `<link>` or `<iframe>` built from config values; no requests
   to `127.0.0.1`, `localhost` or LAN addresses; never load subscription, provider or rule-set
   URLs; no latency tests. It must work offline from `preview/index.html` (`file://`).
2. **Keep only what is drawn (allowlist).** At parse time keep only:
   - proxies: `name`, `type`, `dialer-proxy` (kept as `via`: a proxy or group name)
   - proxy groups: `name`, `type`, `proxies` (member names), `use` (provider names), `filter`,
     `exclude-filter`, `include-all*` flags, `default-selected` (a member name)
   - proxy providers and rule providers: the map key (name) and `behavior`
   - rules: the rule lines
   - top level: `mode`

   Drop everything else, especially `server`, `port`, `password`, `uuid`, `cipher`, keys, `sni`,
   `*-opts`, `secret`, `external-controller`, and every `url`. Don't keep the raw YAML text in
   state, `localStorage` or anywhere else, and don't log it.
3. **Never commit a real config.** This repository is public. Develop and test with
   [`fixtures/sample-config.yaml`](../../fixtures/sample-config.yaml) (all fake).
4. **Dependencies:** the YAML parser (`yaml`) is already in `package.json`. The only other
   additions allowed are the self-hosted fonts `@fontsource-variable/fredoka` and
   `@fontsource-variable/nunito` (SIL OFL), see "Fonts" below. Nothing else.

## Fonts: zero requests, same look

Fredoka and Nunito are part of the v0.5 look, so keep them, but self-host them: import the
Latin subsets of the two Fontsource packages in `src/main.tsx`, remove the Google Fonts `<link>`
tags from `index.html`, and inline the `.woff2` files as data URIs in the single-file preview
(Vite `build.assetsInlineLimit`, or extend `scripts/build-preview.mjs` to inline `url(…)` assets).
Opening `preview/index.html` must make **zero** requests. Keep these fallbacks: display
`Fredoka, ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif`; body
`Nunito, system-ui, sans-serif`. CJK and emoji names fall back to system fonts.

## Decisions from review (round 1, PR #2)

- **First screen = the v0.5 map** with rule blocks and sample host paths. Show each basket's
  rule count on its name line ("🤖 AI · 5 rules"), but order baskets by first use, not by count.
  The prototype's per-target list becomes the Details **overview** (Inspect depth), not the map.
- **Baskets are rule targets only.** Groups that no rule targets directly (for example region
  groups) appear as basket chips inside their parents and in Details.
- **Front cat wording:** `select` → `default-selected` if it is a member, otherwise the first
  member, tagged "default". `url-test`, `fallback`, `load-balance` → the first member as a
  "candidate", tagged "auto", drawn with a dashed ring. Never call it "active" or "in use": the
  live pick can differ (dashboard choice, `profile.store-selected` cache).
- **`dialer-proxy`:** show it in Details as "Via <name>" (clickable). Not on the map in v1.
- **Colours:** coats round-robin from `FURS` (not white or lilac); `COAT_COLORS` everywhere, so a
  cat has the same colour in every place. No grey-for-everything.
- **Placement:** the sidebar "Config" page with the empty state from this brief. The demo's mode
  switch and System proxy toggle stay on the Routing page only.
- **Tokens, not new hex colours** in CSS (`--mc-line-accent` for connectors; add a token such as
  `--mc-danger` for errors if needed).

## Where it lives

- Sidebar: a new nav item **"Config"** (after "Routing"). It shows the new page instead of the
  routing page. The existing demo Routing page must keep working unchanged.
- **Empty state:** one card, a drop zone for `config.yaml` with two buttons: "Choose file" and
  "Try sample" (the fixture, bundled with Vite's `?raw` import). One short line: "Stays in your
  browser". Optional "Paste" (textarea). English copy, short.
- **Loaded:** the card head shows the file name, counts (cats · baskets · rules), the config's
  `mode` as a read-only pill, and "Close" (clears everything).
- Parse errors: a friendly one-line message in the card, no stack traces.

## Code layout

- `src/lib/config/parse.ts`: `parseConfig(text: string): ConfigModel` (allowlist above).
- `src/lib/config/evaluate.ts`: domain evaluation (below).
- `src/lib/config/view.ts`: `ConfigModel` → what the map draws.
- `src/lib/config/*.test.ts`: tests.
- `src/components/config/`: the page and anything that only it needs.

Reuse the map components in `src/components/map/` and the assets in `docs/ASSETS.md`. **Prefer
small optional props on existing components over copies.** If `RoutingView` doesn't fit, add a
small sibling view type rather than forking the components.

## What the map shows

Same columns and look as v0.5: You → Rules cat → gates → baskets / DIRECT / REJECT → website pills.

**Gates = rule blocks.** Real configs have hundreds of rules. Merge *consecutive* rules with the
same target into one gate (this keeps first-match order). Label: the number range (`#5–9`) and
the main type with a count (`rule-set ×2`, `geosite:cn`, `the rest`); port dot in the target's
colour. More than 14 blocks: show 13 and a "+N more" gate that scrolls the Rules panel there.

**Baskets = groups that rules point to**, in order of first use. Built-ins:
- `DIRECT`: the white DIRECT cat (as on the routing page).
- `REJECT`, `REJECT-DROP`: a closed **cat flap**. This is a new small visual: design it from the
  same parts (wicker or a card colour, an `mc-pill`), and add it to ASSETS.md and DESIGN.md §1.
- `PASS`: no basket; the gate shows "pass".

With more than 5 baskets, use compact baskets (for example 120 px tall). The map may grow
taller; keep it 1100 px wide; text never smaller than 12 px.

**Inside a basket.** A config file has no runtime state, so be honest about it:
- The awake cat is the **default pick**: the first member, followed through nested groups to a
  real cat. Its tag shows "default" for `select` and "auto" for `url-test`, `fallback` and
  `load-balance`, instead of `ms`.
- Rim members sit **in config order, evenly spaced**, not by latency: latency is unknown offline.
  No signal bars.
- A member that is another group: a small wicker basket chip instead of a cat head. Clicking it
  focuses that group.
- `use:` providers and `include-all`: a dashed "provider" chip with the provider name; the
  members are not loaded. Show `filter` in the group details.
- More than 6 members: 5 heads and "+N".

**Cats** get coats round-robin from `FURS`, except white (DIRECT) and lilac (Rules cat). You may
add up to 4 new coats to `FURS` and `COAT_COLORS` in the same soft palette if many cats share a
colour. Show only name and type (`ss`, `vmess`, …), never server details.

**No traffic data:** draw every band at one calm width (about 3 px). No courier kittens by
default. Never invent traffic or latency numbers.

**Website pills** (right column): about 10 sample hosts (`claude.ai`, `chatgpt.com`, `github.com`,
`google.com`, `youtube.com`, `netflix.com`, `bilibili.com`, `taobao.com`, `apple.com`,
`arxiv.org`) plus domains the user tests (at most 12; the oldest drops out). Each pill sits in
front of the basket its domain goes to. Use "+N more" bundles as on the routing page.

**Motion:** testing a domain, or clicking a pill, lights its path and sends **one** kitten along
it once (`mc-trip`, one iteration). Nothing moves with `prefers-reduced-motion`.

## Evaluating a domain offline (honest)

Assume a browser request: TCP to port 443 of the typed domain. Evaluate rules top to bottom and
give every rule one of four results:

| Result | When |
| --- | --- |
| `match` | `DOMAIN`, `DOMAIN-SUFFIX`, `DOMAIN-KEYWORD`, `DOMAIN-REGEX` that match; `DST-PORT` / `NETWORK` that fit TCP 443; `MATCH` |
| `likely` | `GEOSITE,<list>` where the domain is in our small built-in list (reuse and extend `GEOSITE` in `src/data/demo.ts`) |
| `unknown` | needs data we don't load: `RULE-SET` (domain / classical), any other `GEOSITE` (our lists are tiny, so "not in our list" is not a "no"), `GEOIP` and IP rules *without* `no-resolve` (need DNS), `PROCESS-NAME`, `SRC-*` |
| `no` | everything else, including IP rules *with* `no-resolve` (they skip domains) and ipcidr rule-sets with `no-resolve` |

`AND`, `OR` and `NOT` combine their parts with three-valued logic (`match` / `no` / `unknown`).

The answer is the first `match` or `likely` rule. Every `unknown` rule above it goes into
"could be caught earlier by". On the map: `match` = solid band; `likely` = solid band and "≈" on
the pill; earlier unknowns = a small "?" on the pill, listed in Details.

With the sample config, for example:
- `claude.ai` → `#5 DOMAIN-SUFFIX` → 🤖 AI → 🇺🇸 美国 01; could be caught earlier by
  `#4 RULE-SET reject`.
- `youtube.com` → `#10 GEOSITE youtube` (≈) → 📺 流媒体 → 🇭🇰 香港节点 → 🇭🇰 香港 01; could be
  caught earlier by `#4`, `#9`.
- `arxiv.org` → `#20 MATCH` → 🐟 漏网之鱼 → 🚀 节点选择 → ♻️ 自动选择 → 🇭🇰 香港 01; could be caught
  earlier by `#4`, `#9`, `#10`, `#11`, `#16`, `#18`.

If `mode` is `direct`, everything goes to the DIRECT cat; say so in the card head. If `mode` is
`global`, mihomo sends everything to its built-in `GLOBAL` group, whose pick is runtime state:
draw one bypass band to a "GLOBAL" basket and show its pick as unknown. Don't guess it.

## Panels

- **Rules:** the full list, read-only (no dropdowns, no ×), with a search box. Paginate or
  virtualize above ~200 rules. Numbers match the gates. Hovering a row lights its gate.
- **Details:**
  - overview: counts (cats by type, groups by type, rules by type)
  - basket: type, members in config order, chain to the default cat
  - cat: name and type
  - gate: its rules
  - website: the evaluation, including "could be caught earlier by"

## Done when

- [ ] `npm test` and `npm run build` pass.
- [ ] Tests:
  - `parseConfig` with the fixture: CJK and emoji names, nested groups, providers, a logical
    rule, `no-resolve`, bad YAML
  - **privacy:** `JSON.stringify(parseConfig(fixture))` contains none of `FAKE-PASSWORD`,
    `FAKE-SECRET`, `FAKE-SUBSCRIPTION-TOKEN`, `FAKE-RULES-TOKEN`, `example.com`, `192.0.2.10`
  - evaluation: the three examples above, and `AND((DST-PORT,443),(NETWORK,UDP))` → `no`
- [ ] `grep -rnE "fetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon" src/` finds nothing.
- [ ] `npm run preview:html` was run and `preview/index.html` is committed; the Config page works
  from it offline, with "Try sample", and opening it makes zero network requests (fonts inlined).
- [ ] A fixture-based privacy test exists (the inline-YAML test alone is not enough).
- [ ] DESIGN.md gets a short section "Config view" (what it shows, and what it cannot know
  offline); the gesture table and cat states list the new pieces (cat flap, basket chip, provider
  chip); ASSETS.md lists any new asset.
- [ ] UI copy stays English. Names from a config (CJK, emoji) are shown as they are. The CJK test
  in `src/App.test.tsx` covers UI copy only; keep it passing.

## Out of scope

Editing or saving the config, connecting to mihomo, latency tests, downloading providers or
rule-sets, subscriptions, system proxy. Don't change the demo Routing page beyond shared props.

## When you reply in the PR

List what you built, which assets and components you reused, every new token, coat, icon or
dependency you added and why, and anything from this brief you could not do.

Write "Claude" as a plain word: an @-mention of it notifies an unrelated GitHub account. You
don't need to mention anyone; Claude reads the PR on a schedule and starts your next task.
