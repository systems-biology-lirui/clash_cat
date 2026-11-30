# Roadmap

## Where we are (v0.3)

- Routing page with demo data: nodes, websites, rules, simulated traffic and latency.
- Drag-to-reroute creates custom rules in memory.
- Unit tests for rule matching, routing, encodings and geometry; a render smoke test.

## Next steps

Do these roughly in order. Each one is a good single task for an AI assistant.

### 1. Live data from a local mihomo core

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
| Nodes and groups | `GET /proxies` | `ProxyNode[]` (skip groups for the map, or show the selected member) |
| Latency test | `GET /proxies/{name}/delay?url=…&timeout=…` | `ProxyNode.latencyMs`, "Test latency" button |
| Switch a group's node | `PUT /proxies/{group}` with `{ "name": "…" }` | Global mode cat picker |
| Rule list | `GET /rules` | base rules (type, payload, proxy) |
| Active connections | `GET /connections` (also streamed over WebSocket) | websites: `metadata.host`, `chains`, `rule`, `rulePayload`, `upload`, `download` |
| Total traffic | `GET /traffic` (WebSocket stream, up/down per second) | Upload / Download stats and trunk width |
| Mode | `GET /configs`, `PATCH /configs` with `{ "mode": "rule" }` | mode switch |

Suggested approach:

1. Add `src/api/mihomo.ts` with a small typed client (base URL + secret from settings or
   `import.meta.env.VITE_MIHOMO_URL` / `VITE_MIHOMO_SECRET`; never commit a real secret).
2. Add `src/data/live.ts` that turns API responses into `ProxyNode[]`, `Site[]` and `Rule[]`.
   - Group connections by `metadata.host` to get websites.
   - Per-website rate: poll `/connections` every second and diff `upload`/`download` per
     connection id.
   - The last entry of `chains` is usually the outbound node.
   - Assign coats round-robin for unknown nodes; keep DIRECT white.
3. Keep demo data as a fallback when the core is not reachable, and show which one is in use.
4. Unit-test the mapping functions with recorded JSON fixtures.

### 2. Keep and export custom rules

- Save `customRules` in `localStorage`.
- Add a "Copy as Clash YAML" button. `toClashLine()` in `src/lib/rules.ts` already formats
  one rule as `DOMAIN-SUFFIX,youtube.com,Tokyo 01`.
- Open question: as far as we know, the API can list rules but cannot insert new ones at
  runtime. The usual way is to write rules into the profile (or a rule-provider file) and
  reload the config. Verify against the current mihomo docs before building this.

### 3. Run it as a mihomo dashboard

`npm run build` writes a static site to `dist/` with relative paths (`base: './'` in
`vite.config.ts`). mihomo can serve a dashboard folder with `external-ui` (see the
`external-ui`, `external-ui-name` and `external-ui-url` options in the docs), so the cats could
open from the core's own address.

### 4. More pages

Proxies (all cats, groups, latency tests), Rules (full list with search), Logs, Settings
(controller URL, secret, theme). Reuse `Cat`, the tokens in `styles.css` and the same tone colours.

### 5. Polish

- Scale the map to fit narrow screens instead of scrolling.
- Group many websites (e.g. "+12 more") when there are too many pills.
- Hover tooltips with exact numbers for bands and kittens.
- Optional sound or haptics when a kitten arrives (respect reduced motion and a mute switch).
