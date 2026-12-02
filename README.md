# Clash Cat · Meow Clash

A cute, **Meow-first** routing map for [Clash](https://wiki.metacubex.one/) / mihomo users.
Proxy nodes are cats, policy groups are baskets of cats, websites are little pills, and courier
kittens carry your traffic along yarn — so you can *see* which website goes through which group
and which cat, and change it by dragging.

> Status: **v0.5, demo and read-only config preview.** The routing demo runs on sample cats,
> groups, websites and rules (`src/data/demo.ts`). Connecting to a real mihomo core is a later step —
> see [docs/ROADMAP.md](docs/ROADMAP.md).

## Use it as a local Clash dashboard

Start your Clash or mihomo client, then run `node scripts/serve-local.mjs` from this checkout. Open
`http://127.0.0.1:5174/?live`. The **Live** map reads the running core and refreshes its
connections about every two seconds. **Routing** and **Config** still work offline in the
standalone preview.

The dashboard expects a controller on `127.0.0.1:9090` and an HTTP or mixed proxy port on
`127.0.0.1:7890`. If your client uses other ports, set `MEOW_CONTROLLER_PORT` or
`MEOW_PROXY_PORT` before running the command. Set `MEOW_CONTROLLER_SECRET` in the launcher's
environment if the controller requires it. The launcher keeps the secret on the server and
binds to `127.0.0.1`. Do not put the secret in a URL or commit it.

- **Pin website** pins a domain on the right, even when it has no active connections. The
  browser remembers the watchlist locally.
- Select a website and click **Check HTTPS** to open a TLS connection through the local Clash
  proxy. The badge reflects the latest manual check. A missing local proxy is shown separately.
  A failed check highlights the website and its last observed route, when available. The check
  uses an unauthenticated local HTTP/mixed listener.
- Read the small dialer cats from left to right, ending at the exit cat. Details lists the full
  chain. **Build chain** lets you order nodes and copy the corresponding YAML fields. Merge the
  fields into the matching proxy definitions before reloading Clash.
- Related hostnames are grouped by domain and observed route. The map uses short display names
  and Details shows exact hostnames, proxy names and the reported rule.

This version reads the core. Proxy rules, node selection and system settings are managed in your
existing Clash client.

## Preview without installing anything

Open **[`preview/index.html`](preview/index.html)** in a browser: download the repo (or just that
file) and double-click it. The app, styles, script and Latin fonts are inlined, so it works from
`file://` with no server or external requests.

After changing the code, rebuild it with `npm run preview:html` and commit the new file.

## Inspect a local Clash config

Open **Config** and choose a Clash or mihomo `.yaml` / `.yml` file or select **Try sample**.
The map shows ordered rule blocks, configured destinations and sample domains. Use **Test domain**
to see a host's predicted path and any earlier rules that might change it. The app reads the file
in memory. **Close** clears the preview.

## What the map shows

```
You ── Rules cat ──< rule gates >── baskets (groups) + DIRECT ──< websites
```

| You see | It means |
| --- | --- |
| Width of a yarn band | Traffic on that path (bands stack: what goes into a cat comes out of it) |
| Size of a courier kitten | Traffic of that website (or bundle) |
| Speed of a courier kitten | Latency of the cat carrying it (fast kitten = low latency) |
| Signal bars and `ms` on a cat's tag | Latency (3 bars < 80 ms, 2 ≤ 150 ms, 1 slower) |
| Basket | A policy group. The awake cat in front does the work; the others sleep on the rim, faster ones further left |
| Numbered gate | A rule; same number as in the rule list |
| Colour | Which cat: each coat has its own colour on bands, collars and icons |
| Dashed band | DIRECT (no proxy) |
| Sleeping cat with "z" | Cat with no traffic right now |
| "+N more" | More websites in that group; click to open |

Interactions:

- **Drag a website onto a basket** (or the white DIRECT cat) to reroute it. This adds a
  `DOMAIN-SUFFIX` rule at the top of the rule list; **Undo** is in the toast. Drag it back to
  remove the rule.
- **Click a sleeping head** on a basket rim to wake that cat: it becomes the group's selected node.
- **Hover** anything to light up its path; **click** to pin it and see details; *Show all* clears it.
- **Rule / Global / Direct** mode switch, like Clash.
- Change any rule's group with its dropdown; remove custom rules with ×.
- **Test a domain** to see which rule catches it, which group and which cat carry it.

## Quick start

Requires Node.js 20 or newer.

```bash
npm install
npm run dev           # open http://localhost:5173
```

Other scripts:

```bash
npm test              # unit tests (vitest)
npm run typecheck     # TypeScript only
npm run build         # typecheck + production build into dist/
npm run preview       # serve the production build
npm run preview:html  # rebuild preview/index.html (single file)
```

## Project structure

```
src/
  data/demo.ts        demo cats, groups, websites, rules, GEOSITE lists
  lib/rules.ts        Clash-style rule matching (pure, tested)
  lib/policies.ts     groups + DIRECT: names, which cat works for which group
  lib/encodings.ts    traffic / latency -> width, size, speed, bars, position
  lib/geometry.ts     map coordinates and every SVG path
  lib/derive.ts       app state -> everything the map needs to draw
  lib/highlight.ts    what lights up on hover / click
  state/reducer.ts    app state and actions
  components/         Cat, RoutingMap (+ map/), RulesPanel, DetailsPanel, ...
  styles.css          all styles (mc- prefix, tokens in :root)
docs/
  DESIGN.md           the concept (Meow-first, cat vocabulary) and the spec
  ROADMAP.md          architecture and next steps, incl. live data from mihomo
preview/index.html    single-file build for previewing (generated)
scripts/              build-preview.mjs
design/Main.dc.html   the Claude Design artboard of v0.5 (reference only)
concept/              earlier 3D diorama concept (reference only)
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
- "Add the 'testing' and 'lost' cat states from DESIGN.md §1."

## 中文速览

- **Meow-first**：以猫猫地图为核心的 Clash / mihomo 界面，配置文件只是导出结果，不是操作的地方。
- 节点是猫，策略组是猫窝（篮子）：前面醒着的猫是当前选中的节点，其他猫睡在篮子边上，越靠左延迟越低。
- 规则是中间带编号的小门（编号和下面的规则列表一致）；网站是右边的小胶囊，多的会收进 "+N more"。
- 线的粗细和小猫大小 = 流量；小猫跑多快 = 延迟；颜色 = 哪只猫。
- 规则模式下，把网站拖到另一个篮子上，就会在规则列表最上面加一条 `DOMAIN-SUFFIX` 规则，可以撤销（Undo）。
- 点篮子边上睡着的猫，就会叫醒它，换成这个策略组的节点。
- 直接预览：双击打开 `preview/index.html`（单文件，不需要安装）。
- 开发：`npm install`，然后 `npm run dev`，打开 http://localhost:5173 。改完代码后 `npm run preview:html` 更新预览文件。
- 让 GPT 继续开发前，先让它读 `AGENTS.md` 和 `docs/DESIGN.md`。
