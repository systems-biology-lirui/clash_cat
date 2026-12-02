# Meow Clash · Design spec (v0.5)

This is the source of truth for how the app looks and behaves. If the code and this file
disagree, fix one of them on purpose and say which in the commit message.

- §0–§1 are the **concept**: why the app works the way it does. Read them before adding features.
- §2–§9 are the **spec** of what is built now (v0.5).
- §10 lists design decisions, including versions that were tried and not adopted.

## 0. Meow-first

Meow Clash is a **Meow-first** Clash client: **the map is the interface**. You change routing by
acting on cats, baskets and websites. The config file is something the app writes for you (an
export, or a small override file), not the place where you work.

### Audience and first use

The local prototype opens Config. Its Chinese tutorial simulates payment, subscription
import and a 24 MB allowance in memory. Each website visit spends the amount on its
button. Both the store and the example provider directory lead to a small cat map.
An explicit Live deep link continues to open the read-only controller dashboard.

Design first for women who have bought a Clash configuration to use ChatGPT and
want to import it and get on with their day. The first-run goal is to import the
configuration, understand its status and know what to do next. Show a successful
import separately from an observed connection or a connectivity check.

Give the first screen one primary action. After import, let a website and its cat
carry the visual story. Keep the composition calm, with room around each object.
Reveal the full route, rule gates and proxy groups when the user explores the map.
Chain inspection, drag-to-build and YAML export belong in an optional advanced view.
Anyone can open it when they need it.

For a first-use review, hand someone a purchased config and ask them to use ChatGPT.
Observe whether they can find the import action, tell what has been verified and
identify the next step without anyone explaining a rule or a dialer.

### Principles

1. **The map is the product.** Every routing decision a normal user makes can be done on the map.
   Panels add detail and keyboard alternatives; they are never required.
2. **One gesture, one Clash concept.** Each gesture maps to exactly one change in Clash terms
   (§1), so results are predictable, explainable and exportable. No invented semantics.
3. **Encodings over words.** Width, size, speed, position and colour carry the data. UI text
   stays short; the legend is the only place that explains encodings.
4. **Calm by default.** Motion carries data, not decoration. Kittens travel, then rest; only
   about 4–5 move at once; lit paths get busier, the rest stays quiet. `prefers-reduced-motion`
   stops all of it.
5. **Safe to play.** Every change shows on the map at once and can be undone. Your subscription
   is never edited in place: your changes live in a separate, small override layer
   (see docs/ROADMAP.md, "Architecture").
6. **Honest.** Show what is real: demo or live data, stale latency, unreachable cats. Never fill
   gaps with made-up numbers without saying so.
7. **English-only, minimal copy.** Free CJK fonts are limited and fixed in style, so the
   interface uses short English labels (Fredoka + Nunito).

### Three depths

| Depth | For | Answers | Where |
| --- | --- | --- | --- |
| **Glance** | everyone | Is it working? Where does my traffic go? Which cat is slow? | The map alone, no reading |
| **Play** | most users | "Send this site through that group", "use the faster cat" | Gestures on the map (§5) |
| **Inspect** | power users | Exact numbers, rule order, Clash lines | Rules and Details panels; export (later) |

New features start at the shallowest depth that can carry them: first ask "what is the gesture
on the map?", then add the panel version for precision and keyboard use.

## 1. Meow vocabulary (cat language)

| Clash concept | Meow | On the map | Gesture |
| --- | --- | --- | --- |
| Proxy node | a **cat** | cat face in its coat; identity colour on collar, bands and icons | click: details |
| Policy group (`select`) | a **basket** | rounded card with a wicker rim | click: group details |
| Selected member | the **awake cat** | 56 px cat in front of the basket, name tag with signal bars and ms | — |
| Other members | **cats asleep on the rim** | small heads on the rim, placed by latency (left = faster) | click a head: wake it (select it) |
| DIRECT | the **white cat** | bottom lane, dashed bands | drop a website on it |
| Rule | a numbered **gate** | small card between the Rules cat and the baskets; same number as in the rule list | hover: light its websites |
| Rule engine | the **Rules cat** (glasses) | reads the gates top to bottom | — |
| Custom rule | a **dashed gate** | dashed card on top, dashed row with × in the list | drag a website onto a basket |
| Traffic | **yarn** and **courier kittens** | band width and kitten size | — |
| Latency | **how fast kittens run** | kitten speed, signal bars, place on the rim | Test latency |
| Website (host) | a **pill** | icon by kind; plug dot in Rule mode | click: details · drag: reroute |
| Many websites | a **"+N more" bundle** | dashed pill | click: open / "Show less" |
| Mode | how the Rules cat works | Rule: reads gates · Global: everything to the Proxy basket · Direct: everything to the white cat | Rule / Global / Direct |
| REJECT / REJECT-DROP | a closed **cat flap** | end of a rejected sample path in Config | click for details |
| Nested group | a small **basket chip** | on the parent basket rim in Config | click for group details |
| Provider reference | a dashed **provider chip** | on the basket rim in Config | click for the group's provider names |

### Cat states

| State | Look | Means | Status |
| --- | --- | --- | --- |
| Awake, working | open eyes, collar, kittens leaving it | selected member carrying traffic | done |
| Napping | closed eyes, floating "z", faded to 65 % | selected but carrying nothing | done |
| Asleep on the rim | small head, closed eyes | member of the group, not selected | done |
| Testing | ears twitch, "…" bubble | latency test running | todo |
| Lost | grey, "?" bubble, its kittens stop | timeout / unreachable | todo |
| New | small sparkle for a while | added by a subscription update | todo |
| Default | normal tag marked `default` | configured default in Config | done |
| Automatic candidate | tag marked `auto`, dashed ring | first configured member of an automatic group in Config | done |

## 2. Page layout

```
┌───────────┬──────────────────────────────────────────────────────────┐
│ Sidebar   │ Top bar   "Routing"     [Rule | Global | Direct]  (System proxy)
│  logo cat │ Stats     Upload · Download · Websites · Cats working
│  nav      │ Map card  "Live routing"   (toast · Undo) (Show all)
│           │           1100 px wide routing map
│           │           legend
│  profile  │ Rules card (wide)                │ Details card (narrow)
└───────────┴──────────────────────────────────────────────────────────┘
```

- Sidebar: `flex: 1 1 220px`, 200–260 px wide. Main: `flex: 999 1 640px`.
  On narrow screens the sidebar stacks above the main column.
- Stats: CSS grid `repeat(auto-fit, minmax(200px, 1fr))`.
- Map card: full width. The map is 1100 px wide and scrolls horizontally when the card is narrower.
- Bottom row: Rules card `flex: 999 1 560px`, Details card `flex: 1 1 320px`; they wrap.
- Page background `#F3EFFA` with three large, very light paw prints (decoration only).

## 3. The routing map

All coordinates live in `MAP` in `src/lib/geometry.ts` (CSS px inside the map box).

```
 You ── Rules cat ──< gates >── baskets (groups) ──< websites
                                DIRECT (white cat)
 x: 12–76   130–210   300–440    540–740, cats at 640     860–1080
```

| Element | Geometry |
| --- | --- |
| Map | 1100 px wide, 656 px tall; grows when an open bundle needs room (height eases 0.4 s) |
| Laptop ("You") | 64 × 56 at x = 12, centred on y = 330 |
| Trunk | (76, 330) → (130, 330), width = all traffic |
| Rules cat | 80 px lilac cat with glasses, blush and whiskers at x = 130–210, centred on y = 330; pink yarn ball at its lower right |
| Rule gates | 140 px cards at x = 300–440, 40 px tall with 10 px gaps (32 / 6 px when there are more than 9 rules); the column is centred on y = 330 and kept on the map. Content: number chip (rule-type colour) + short value (`claude.ai`, `*google*`, `geosite:cn`, `the rest`). Port dot on the right in the target cat's colour, filled while traffic flows |
| Baskets | 200 × 150 at x = 540, tops at 16 / 184 / 352 (step 168), radius 24, background `#FBF9FE`, 26 px wicker rim at the bottom, group name top left |
| Awake cat | 56 px at x = 640, y = basket top + 88 (104 / 272 / 440); name tag above: name · signal bars · ms |
| Heads on the rim | 20 px cats in 28 px buttons at y = basket top + 136, x = 560 + 160 · `latencyPosition(ms)` (log scale 10–250 ms) |
| DIRECT cat | 56 px white cat at (640, last basket bottom + 88) = (640, 590) |
| Website pills | 220 × 38 at x = 860. Per policy: the 3 busiest websites, then "+N more". Centred on their cat, 44 px apart, 12 px extra between policies, kept within y = 36–630 (pushed apart top-down, then squeezed up from the bottom). When a bundle is open the map grows instead |
| Band curves | cubic Béziers with both control points at one x: Rules cat → gate x = 255, gate → cat x = 526, cat → pill x = 764, bypass (Global / Direct) x = 411 |

Layer order, bottom to top: baskets → bands (rim tracks, trunk, bypass, gate bands, pill bands)
→ courier kittens → laptop and Rules cat → gates → awake cats → heads on the rims → pills →
drag preview. Kittens pass *behind* cats and pills, so they look like they go through them.

## 4. Visual encodings

All tuning numbers are in `ENCODING` in `src/lib/encodings.ts`.

| Channel | Encodes | Rule |
| --- | --- | --- |
| Band width | traffic (KB/s) | **linear**: 36 px per 8000 KB/s, at least 2 px, 0.5 px steps |
| Band stacking | flows add up | Bands leave the Rules cat stacked in gate order, arrive at each cat stacked in gate order, and leave each cat stacked in pill order. At every cat, width in = width out |
| Kitten size | traffic of its pill | `16 + 22·√(kbps / 2800)`, 16–40 px |
| Kitten speed | latency of its cat | `520 / (1 + ms / 60)` px/s; cycle = path length ÷ speed ÷ 0.45 |
| Kitten rhythm | calm motion | travel during 45 % of the cycle, rest 55 %; two kittens per trip, half a cycle apart; the second one only on lit trips |
| Signal bars | latency | 3 bars < 80 ms, 2 bars ≤ 150 ms, 1 bar slower |
| Place on the rim | latency | log scale, 10 ms (left) … 250 ms (right) |
| Colour | which cat | identity colour of the coat (table below) on bands, collar, gate port, rule dot, pill icon |
| Dashes | DIRECT | DIRECT bands use dash `8 6` |
| Closed eyes + "z" | no traffic | awake cat fades to 65 % |
| Pill bounce | a kitten arrives | scale 1.05 at the end of each trip (same cycle as the kitten) |
| Opacity | highlight | nothing lit: bands 0.55 · lit: 0.9 · not lit: 0.12; kittens of unlit trips hide |

Band width is linear (v0.3 used a square-root scale) because stacked bands must add up: a cat's
band is exactly as wide as its websites' bands together. Kitten size stays square-root so small
flows still get a visible kitten.

Identity colours (`COAT_COLORS` in `src/theme.ts`):

| Coat | Cat (demo) | Band | Soft | Ink |
| --- | --- | --- | --- | --- |
| ginger | Tokyo 01 | `#F0A050` | `#FFEBD6` | `#8A4A10` |
| grey | Hong Kong 02 | `#7D93C4` | `#E6ECF7` | `#33466E` |
| siamese | Singapore 03 | `#B08968` | `#F3E9E0` | `#6B4A33` |
| black | US West | `#5E4E86` | `#E9E5F2` | `#3A2F57` |
| white | DIRECT | `#B9B2CB` | `#F1EFF6` | `#4A4560` |
| lilac | Rules cat, logo | `#9C88D8` | `#F1ECFB` | `#4A2F9E` |

Demo traffic wobbles by ±10 % every 2.4 s; band widths and kitten sizes ease over 0.9 s, and
band paths morph over 0.45 s (CSS `d` transition).

## 5. Interactions

### Highlight

- **Hover** lights a website, cat, basket or rule and everything connected to it. **Click** pins
  it (focus) and shows it in the Details card; *Show all* clears the focus.
- Hover wins over focus. Nothing is lit while a pill is being dragged. Rules only light up in
  Rule mode.
- Lit things: bands 0.9, pills `#F7F3FE`, gate and rule row borders, the cat's tag and ring.

### Gestures

| Gesture | Means in Clash | Status |
| --- | --- | --- |
| **Drag a website onto a basket or the white cat** (Rule mode) | add `DOMAIN-SUFFIX,<host>,<group>` at the top of the rules | done |
| Drag it back to where its rules send it | remove that custom rule | done |
| **Click a sleeping head** on a basket rim | select that member (`PUT /proxies/{group}` when live) | done (demo) |
| Details → group → click a cat | same as above, 52 px targets | done |
| Details → website → **Route via** | same as dragging, keyboard friendly | done |
| Rule row dropdown | change where a rule sends traffic | done |
| × on a custom rule | remove it | done |
| **Undo** in the toast | revert the last drag (toast stays 6 s) | done |
| Click "+N more" / "Show less" | open / close a policy's bundle | done |
| Rule / Global / Direct | proxy mode | done |
| Test a domain | which gate catches it → group → cat | done |
| **Config → Choose file / Try sample** | inspect a Clash YAML file in a read-only map | done |
| **Add recording / Try sample recording** | play recorded traffic with routes estimated from the open config | done |
| **Pin website** in Live | pin a domain in the website column | done |
| **Build chain** in Live | draft an ordered set of dialer settings to copy into the config | done |
| Double-click a website in Live | pin its domain locally | done |
| Routing → Build chain, drag one foreground cat onto another or activate cats in order | draft entry → exit dialer settings in the demo | done |
| Routing → Auto demo · Proxy | simulate probe results and select the lowest-latency member | done |
| **Check HTTPS** in Live Details | test TLS through the local HTTP/mixed proxy | done |
| Scrub the replay timeline | inspect an earlier or later traffic bucket | done |
| Click a rule block or basket in Config | inspect the block's rules or the group's members | done |
| Test or click a domain in Config | show the offline route and play one courier trip | done |
| Click a configured member or dialer reference | inspect the referenced node or group | done |
| Drag a gate up or down | reorder rules | todo |
| Long-press a cat | test that cat's latency | todo |
| Drag a cat into another basket | add it to that group (needs a config write) | todo |
| Drop a website on the cat flap | REJECT | todo |

### Drag to reroute

1. Press a website pill and move more than 6 px (shorter presses are clicks).
2. A dashed line follows the pointer from the pill. Every awake cat shows a dashed ring. The
   basket under the pointer (±12 px), or the white cat within 64 px, gets an accent border; its
   cat grows to 1.12× with a solid ring and the line snaps to the cat's right edge.
3. Drop: `rerouteSite()` puts `DOMAIN-SUFFIX,<host>` → that policy at the **top** of the rule
   list (dashed gate and row, × to remove) and replaces any older custom rule for that website.
   A toast says "Rule added" / "Rule updated" / "Rule removed" with **Undo**.
4. If the other rules already send the website there, no rule is added (dragging a website back
   removes its custom rule).
5. If the website lands in a closed bundle, the bundle opens so you can see it.

### Config view

Config opens a local YAML file in memory or loads the bundled synthetic sample. The map groups
consecutive rules with the same target, keeps first-match order and shows a count on each target
basket. Uniform bands carry sample and tested domains. A dashed band means DIRECT, `≈` means a
likely match from a small GEOSITE sample, and `?` points to earlier rules that could change the
result. Details names those rules. A test assumes a TCP request on port 443.

Basket rims show members in file order. The front cat is a configured default or a candidate
when any group in the chain is automatic. Details labels each group step. The global pick,
provider contents, current connections, live selections
and latency are unknown offline. A domain click plays one courier trip and reduced motion hides
it. The Rules panel preserves the original numbers across search and pagination.

### Config replay

Load a recording after opening a config. Band width and kitten size use the recorded upload
and download rates. The offline YAML evaluator estimates rules, destination picks and dialer
hops. Kittens travel at one speed because the recording has no latency measurements.

The whole recording determines gate and pill placement. The timeline updates widths without
reordering them. Quiet gates and pills fade until they carry traffic. Details shows the matching
rule for each exact host in a grouped pill and expands the configured dialer chain. Replay
reads files in memory. Close clears the config and recording.

### Live Clash

The local dashboard reads the core's active connections, rules and proxy groups. Traffic
widths follow the change in byte counters. For a resolved dialer chain, the band from the
gate enters the first cat. Arrows connect the actual cats from entry to exit, then the
exit fans out to its websites. A dialer group keeps a basket even when it has no separate
website connections. Live resolves these links from configured dialers and current group picks.
An unresolved chain keeps its inline hop indicators.

Watched websites stay visible with zero traffic. An explicit HTTPS check uses the local
proxy and adds a badge when the TLS connection fails. An idle website remains idle until
a check produces a result. A failed check keeps the last observed path and highlights the
website and its exit. Rules without a matched controller rule number have a separate unknown
gate. Live shortens names on the map and keeps original labels in Details.

Live excludes controller-internal (`Inner`) connections from website traffic. Group details
show manual or automatic selection, the controller's current pick and each member's dialer.
Live ranks visible website bands by their current upload plus download rate. Width falls
exponentially with rank toward a thin baseline. A collapsed
bundle ranks by its combined rate. Equal rates share a width and idle websites draw no
traffic band. A single active destination takes the widest rank. A common scale keeps
the sum within the trunk's width budget. Each bundle divides its width among its routes
in proportion to their rates so gate and dialer bands still add up.

The Live canvas fits the occupied lanes. Source, rule gates, proxy path and websites
share one reading direction. Up to six gates are shown, including the overflow gate.
Within each lane, watched or failed sites come first, then services with a recognised icon.
Sites in each tier keep a stable order while rates change. Each visible rate sits beside
its website. Pinning and chain drafting open on demand.

### Modes

| Mode | Map | Rules card |
| --- | --- | --- |
| Rule | bands go through the gates | normal |
| Global | one bypass band from the Rules cat to the Proxy basket; gates fade to 30 % | rows fade, pill "Skipped · all via Proxy" |
| Direct | one dashed bypass band to the white cat | rows fade, pill "Skipped · all direct" |

Dragging is off outside Rule mode. (Real mihomo uses a separate GLOBAL selector in Global mode;
the demo uses the Proxy group, see `GLOBAL_POLICY_ID`.)

## 6. Rules

- Types: `DOMAIN-SUFFIX`, `DOMAIN-KEYWORD`, `GEOSITE` (small demo lists; `cn` also matches
  `*.cn`), `MATCH`.
- A rule's target is a **policy**: a group id or `direct`. Never a single node: picking a node is
  what selecting a member of a group is for.
- Effective order: custom rules (newest first), then base rules. First match wins; `MATCH` is last.
- Global and Direct modes skip rules, but the matched rule is still computed for display.
- Config line format (for a future export): `TYPE,value,Group name` and `MATCH,Group name`
  (`toClashLine()`).

Rule-type chip colours (`RULE_CHIP` in `src/theme.ts`): DOMAIN-SUFFIX lilac, DOMAIN-KEYWORD
orange, GEOSITE green, MATCH grey. The same colours mark the gate numbers on the map.

## 7. Visual language

**Colour tokens** (`:root` in `src/styles.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--mc-bg` | `#F3EFFA` | page |
| `--mc-card` | `#FFFFFF` | cards |
| `--mc-ink` | `#2A2340` | text |
| `--mc-muted` | `#625A78` | secondary text (≈ 6.4:1 on white) |
| `--mc-accent` | `#5B3FB0` | selection, primary button, rings |
| `--mc-accent-soft` | `#EFE9FC` | selected backgrounds |
| `--mc-line` / `--mc-line-strong` | `#ECE5F8` / `#D9CEF3` | borders |
| `--mc-surface` / `--mc-surface-2` | `#F6F2FD` / `#FBF9FE` | tiles, rows, baskets |
| `--mc-wicker-light` / `--mc-wicker-dark` | `#F3EADF` / `#EADDCD` | basket rim stripes (6 px) |
| `--mc-wicker-ink` | `#6B4A33` | group pill text in the rule tester |

**Type**

- Fredoka 600–700: page title (34 px), card titles (20–22 px), numbers, cat and group names.
- Nunito 500–900: everything else (11–15 px).
- `ui-monospace`: rule values, gate values, the domain tester, rule labels in lists.

**Shapes:** cards radius 32 px, baskets 24 px, tiles 18 px, gates 12 px, pills and buttons fully
rounded, soft lilac shadows.

**Cats** (`components/Cat.tsx`, all parts in % of the cat's size, so any size works)

| Part | Shape |
| --- | --- |
| Ears | two triangles (`clip-path`), 38 % × 44 %, darker coat colour, pink inner ear |
| Head | 100 % × 84 % from 16 % down, radial gradient light → coat → dark |
| Eyes | 12 % × 15 % ovals at 47 % height; asleep: thin lines |
| Nose | small pink rounded triangle at 65 % |
| Whiskers | 4 lines (awake cats and the Rules cat) |
| Collar + bell | collar in the cat's identity colour, yellow bell |
| Glasses | Rules cat only |
| Fur | SVG turbulence filter `#mc-fur` roughens the edges (off for mini cats) |

Coats (`FURS` in `src/theme.ts`): Tokyo = ginger, Hong Kong = grey, Singapore = Siamese (blue
eyes), US West = black (yellow eyes), DIRECT = white, Rules cat and logo = lilac.

**Motion**

| Animation | Where | Timing |
| --- | --- | --- |
| Trip (`offset-path`, `mc-trip`) | courier kittens | per trip, from latency; travel 45 %, rest 55 % |
| Hop | kitten body | 0.4 s alternate |
| Arrive (`mc-arrive`) | pills | same cycle as their kitten |
| Morph (`d`) | bands | 0.45 s |
| Blink | awake cats, logo, Rules cat | 5 s |
| Breathe | logo and Rules cat | 3.2 s |
| Float "z" | napping cats | 2.4 s |
| Dash | drag preview line | 0.7 s |

With `prefers-reduced-motion: reduce`, kittens are hidden, all loops and transitions stop, and
the traffic wobble is off.

## 8. Content and accessibility

- UI copy is **English only** and **short**: labels, not sentences.
- Colour is never the only signal: latency is also text (`42 ms`), bars, speed and position.
- Real `<button>`, `<select>`, `<input>`; `aria-pressed` on toggles, `aria-current` on the active
  nav item, `aria-label` on icon-only buttons, cats, heads and pills; targets at least 44 px.
  Exception: heads on the basket rim are 28 px; the group view in Details offers the same action
  with 52 px rows.
- Every map gesture has a panel alternative (Route via, group member list, rule dropdowns).
- The rule list is an ordered list (`<ol>`), because order matters.

## 9. Data model

See `src/types.ts`:

- `ProxyNode { id, name, breed, fur, latencyMs }`
- `ProxyGroup { id, name, members }` (a `select` group = a basket)
- `PolicyId` = a group id or `'direct'`
- `Site { id, host, baseKBps, kind }`
- `Rule { id, type, value, target: PolicyId, custom?, siteId? }`
- `Mode = 'rule' | 'global' | 'direct'`
- `Highlight { kind: 'site' | 'node' | 'group' | 'rule', id }`, `Focus` = a pinned highlight
  (not a rule) or `null`

Data flows one way: **reducer state → `deriveRouting()` → components**. `deriveRouting()` returns
a `RoutingView`: the effective rules, one `SiteRoute` per website, one `PolicyView` per basket /
DIRECT, one `NodeLoad` per cat, the gates, the pill items (with bundles) and every courier trip.

## 10. Design decisions and history

- **v0.3:** cats on an arc, square-root band widths, latency shown by colour (green / orange / red).
- **v0.5 (current):** groups become baskets (the awake cat in front, the others asleep on the rim
  by latency); rules become numbered gates with a short value; stacked linear bands; colour now
  means *which cat*, latency moved to speed, bars and position; "+N more" bundles; drag onto
  baskets; undo toast.
- **v0.6 (explored, not adopted):** number-only round gate badges, and white group cards with a
  coloured cushion instead of the wicker basket. Compared side by side, v0.5 read better, so v0.5
  stays the reference. v0.6 lives only in the design canvas history.
- **Open question:** the basket idea (group = basket) is agreed, but its exact look should blend
  better with the rest of the style. Explore new looks as variations of v0.5, one change at a time.

Known limits: the Routing page uses simulated traffic and latency. Config estimates domain routes
from file data. Both maps keep a fixed width and scroll on narrow screens. Demo custom rules reset
between visits.
