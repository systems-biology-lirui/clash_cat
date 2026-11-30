# Clash Cat · Meow Clash

A cute routing map for [Clash](https://wiki.metacubex.one/) / mihomo users.
Every proxy node is a cat, every website is a little pill, and courier kittens carry
your traffic along yarn — so you can *see* which website goes through which node.

> Status: **v0.3, demo data.** The app runs on sample nodes, websites and rules
> (`src/data/demo.ts`). Connecting to a real mihomo core is the next step —
> see [docs/ROADMAP.md](docs/ROADMAP.md).

## What the map shows

| You see | It means |
| --- | --- |
| Width of a yarn band | Traffic on that path |
| Size of a courier kitten | Traffic of that website |
| Speed of a courier kitten | Latency of the node (fast kitten = low latency) |
| Colour of band, collar and `ms` tag | Latency tone: green < 80 ms, orange ≤ 150 ms, red > 150 ms |
| Sleeping cat with "z" | Node with no traffic |

Interactions:

- **Rule / Global / Direct** mode switch, like Clash.
- **Click** a website or a cat to highlight its path; *Show all* clears it.
- **Drag a website onto a cat** (Rule mode) to reroute it. This adds a
  `DOMAIN-SUFFIX` rule at the top of the rule list. Drag it back to remove the rule.
- Change any rule's cat with its dropdown; remove custom rules with ×.
- **Test a domain** to see which rule catches it and which cat carries it.

## Quick start

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # open http://localhost:5173
```

Other scripts:

```bash
npm test           # unit tests (vitest)
npm run typecheck  # TypeScript only
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
```

## Project structure

```
src/
  data/demo.ts        demo nodes, websites, rules, GEOSITE lists
  lib/rules.ts        Clash-style rule matching (pure, tested)
  lib/encodings.ts    traffic / latency -> width, size, speed, colour
  lib/geometry.ts     1100 x 650 map coordinates and SVG paths
  lib/derive.ts       app state -> everything the map needs to draw
  state/reducer.ts    app state and actions
  components/         Cat, RoutingMap, RulesPanel, DetailsPanel, ...
  styles.css          all styles (mc- prefix, tokens in :root)
docs/
  DESIGN.md           the design spec (layout, encodings, interactions)
  ROADMAP.md          next steps, incl. live data from mihomo
design/
  Main.dc.html        original Claude Design artboard (reference only)
concept/
  clash-cat-3d.html   earlier 3D diorama concept (reference only)
AGENTS.md             rules for AI coding assistants working on this repo
```

## Working on it with an AI assistant

This repo is set up so GPT / Codex / Claude can pick it up locally:

1. Point the assistant at **[AGENTS.md](AGENTS.md)** first (Codex reads it automatically).
2. [docs/DESIGN.md](docs/DESIGN.md) is the source of truth for how things should look and behave.
3. Ask for one change at a time and let it run `npm test` and `npm run build` afterwards.

Example requests:

- "Save custom rules in localStorage and add a 'Copy as Clash YAML' button."
- "Connect the map to my local mihomo at 127.0.0.1:9090 (see docs/ROADMAP.md step 1)."
- "Add an IP-CIDR rule type with tests."

## 中文速览

- 这是一个用猫猫来展示 Clash / mihomo 分流的可视化页面：节点是猫，网站是小胶囊，小猫抱着毛线球运送流量。
- 线的粗细和小猫大小 = 流量；小猫速度和颜色 = 延迟。
- 规则模式下，把网站拖到另一只猫身上，就会在规则列表最上面加一条新规则。
- 运行：`npm install`，然后 `npm run dev`，打开 http://localhost:5173 。
- 让 GPT 继续开发前，先让它读 `AGENTS.md` 和 `docs/DESIGN.md`。
