# Roadmap

## Where we are (v0.5)

- Routing page on demo data: 5 cats, 3 groups (baskets) + DIRECT, 15 websites, 8 rules,
  simulated traffic and latency.
- Gestures: drag a website onto a basket (custom rule, undo), wake a cat on a basket rim,
  open "+N more" bundles, rule dropdowns, Rule / Global / Direct.
- Unit tests for rules, policies, encodings, geometry, routing, highlight and the reducer, plus a
  render smoke test.
- `preview/index.html`: the whole app in one file (`npm run preview:html`).

## Architecture: Meow-first

The map is the interface (docs/DESIGN.md §0). Under it, the app keeps the user's changes apart
from the subscription, so nothing a provider sends can wipe them and nothing the user does can
break the subscription.

```
  Subscription profile (from the provider, read-only) ─┐
                                                        ├─ merge ─> effective config ─> mihomo core
  Meow overrides (the user's changes, small, kept) ────┘                                 │
                                                                                          │ REST + WebSocket
  Meow layer (this app): map, gestures -> intents  <───── live state (nodes, groups, ─────┘
                                                           rules, connections, traffic)
```

1. **Core adapter** (`src/api/mihomo.ts`, to do): a small typed client for mihomo's external
   controller.
2. **Live model** (`src/data/live.ts`, to do): turns API responses into `ProxyNode`, `ProxyGroup`,
   `Site` and `Rule`, so the existing `deriveRouting()` and components work unchanged.
3. **Intents:** every gesture becomes one small object, e.g. `{ kind: 'route-site', host, policy }`
   or `{ kind: 'select', group, node }`. The reducer applies it to the map at once (optimistic) and
   hands it to the core adapter; on failure the map rolls back and says so.
4. **Overrides store:** intents that change config (rules) are kept as a short override list
   (localStorage first, a file later). They are re-applied on top of every subscription update.
5. **Local helper** (later, optional): a small native shell (for example Tauri) or local service
   for what a web page cannot do: write the override file or rule-provider, reload the config,
   set the system proxy.

Which gestures the API alone can do, and which need the helper:

| Gesture | Live mechanism (check against your mihomo version) | Helper needed? |
| --- | --- | --- |
| Wake a cat (select a group member) | `PUT /proxies/{group}` with `{ "name": "<node>" }` | no |
| Switch mode | `PATCH /configs` with `{ "mode": "rule" }` | no |
| Test latency | `GET /proxies/{name}/delay?url=…&timeout=…` (group delay endpoints may exist too: verify) | no |
| Drag a website onto a basket (add a rule) | write the rule into an override rule-provider or profile, then reload the config | probably |
| Change or remove a rule | same as above | probably |
| System proxy switch | OS setting | yes |

As far as we know, the API can list rules but cannot insert them at runtime; verify against the
current docs before building step 5.

## Next steps

Do these roughly in order. Each one is a good single task for an AI assistant.

### 1. Live data from a local mihomo core (read-only)

mihomo exposes a REST API through its **external controller**. Example config:

```yaml
external-controller: 127.0.0.1:9090
secret: "change-me"            # sent as: Authorization: Bearer change-me
external-controller-cors:      # lets the dev server (localhost:5173) call the API
  allow-origins:
    - '*'
  allow-private-network: true
```

Endpoints to use (check names and fields against the official docs for your mihomo version:
<https://wiki.metacubex.one/en/api/> and <https://wiki.metacubex.one/en/config/general>):

| Need | Endpoint | Maps to |
| --- | --- | --- |
| Nodes and groups | `GET /proxies` | `ProxyNode[]`; `Selector` groups → `ProxyGroup[]` (`all` → members, `now` → selected) |
| Rule list | `GET /rules` | base rules (type, payload, proxy → policy) |
| Active connections | `GET /connections` (also streamed over WebSocket) | websites: `metadata.host`, `chains`, `rule`, `rulePayload`, `upload`, `download` |
| Total traffic | `GET /traffic` (WebSocket stream, up/down per second) | Upload / Download stats and trunk width |
| Mode | `GET /configs` | mode switch |

Suggested approach:

1. Add `src/api/mihomo.ts` (base URL + secret from settings or `import.meta.env.VITE_MIHOMO_URL` /
   `VITE_MIHOMO_SECRET`; **never commit a real secret**, this repo is public).
2. Add `src/data/live.ts`: group connections by `metadata.host` into websites; per-website rate =
   diff of `upload` / `download` per connection id between polls. `chains` holds the node and the
   group(s) that picked it; check which end is which in your mihomo version before relying on it.
3. Groups other than `Selector` (url-test, fallback, load-balance) are baskets too, but their
   awake cat is chosen by the core: show it, don't let the user pick (cursor default, no heads).
4. Move nodes, groups and sites from module constants into reducer state (`setData` action).
5. Keep the demo data as a fallback when the core is not reachable, and show which one is in use.
6. Unit-test the mapping functions with recorded JSON fixtures.

### 2. Wake a cat for real

`selectMember` → `PUT /proxies/{group}`. Optimistic update, rollback and a toast on error.

### 3. Real latency

"Test latency" and long-press on a cat → delay endpoint. Show the *testing* cat state while it runs
and the *lost* state on timeout (DESIGN.md §1, cat states).

### 4. Keep and export the user's changes

- Save custom rules (the overrides) in `localStorage`; survive reloads.
- "Copy as Clash YAML" for the overrides: `toClashLine()` already formats one rule as
  `DOMAIN-SUFFIX,youtube.com,Proxy`.

### 5. Apply overrides to the core

Through the local helper: write the overrides as a rule-provider (or a profile patch), reload,
then re-read `/rules` to confirm. Show a short diff before applying ("2 rules added").

### 6. Scale

- Many nodes (subscriptions often have 50–200): a basket shows its awake cat and the fastest few
  heads, then "+N cats"; the group view lists all with search.
- Many websites: bundles exist; also group by registrable domain (`*.googlevideo.com` → one pill)
  and a time window (last 1 / 5 / 15 min).
- Many rules: gates already shrink after 9; beyond ~16 show only gates that caught traffic, plus a
  "+N rules" gate.

### 7. Time

- A small history strip under the map: traffic per cat over the last minutes.
- Markers for changes ("Rule added", "Tokyo selected") so cause and effect are visible.

### 8. Safety

- Multi-step undo history, not only the last change.
- Keep a copy of the last working config before applying anything.
- Never write into the subscription file; overrides only.

### 9. Calm mode

- A motion budget setting (kittens per trip, or kittens off), pause animation when the tab is
  hidden (`document.visibilityState`), mute for any future sounds. Reduced motion already works.

### 10. More pages

Proxies (all cats, groups, latency tests), Rules (full list with search), Logs, Settings
(controller URL, secret, theme). Reuse `Cat`, the tokens in `styles.css` and the identity colours.

### 11. Packaging

- As a mihomo dashboard: `npm run build` writes `dist/` with relative paths (`base: './'`), which
  mihomo can serve via `external-ui` (see `external-ui`, `external-ui-name`, `external-ui-url`).
- As a desktop app with the local helper (step 5).
- Fit the map to narrow screens instead of scrolling.
