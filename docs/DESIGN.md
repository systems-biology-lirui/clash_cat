# Meow Clash · Design spec (v0.3)

This is the source of truth for how the app looks and behaves. If the code and this file
disagree, fix one of them on purpose and say which in the commit message.

## 1. Idea

Show proxy routing as a little journey you can watch:

**You (laptop) → Rules (engine cat) → node cat → website**

Principles:

- **Encodings over words.** Width, size, speed and colour carry the data. Text stays short.
- **Cute but legible.** Rounded type and soft colours, but every text meets 4.5:1 contrast.
- **English-only UI.** Free CJK fonts are limited and fixed in style, so the interface uses
  English copy only (Fredoka + Nunito).
- **Clash semantics, not invented ones.** Rules work like Clash: top to bottom, first match wins.

## 2. Page layout

```
┌───────────┬──────────────────────────────────────────────────────────┐
│ Sidebar   │ Top bar   "Routing"     [Rule | Global | Direct]  (System proxy)
│  logo cat │ Stats     Upload · Download · Websites · Cats working
│  nav      │ Map card  "Live routing"  (Show all)
│           │           1100 x 650 routing map
│           │           legend
│  profile  │ Rules card (wide)                │ Details card (narrow)
└───────────┴──────────────────────────────────────────────────────────┘
```

- Sidebar: `flex: 1 1 220px`, 200–260 px wide. Main: `flex: 999 1 640px`.
  On narrow screens the sidebar stacks above the main column.
- Stats: CSS grid `repeat(auto-fit, minmax(200px, 1fr))`.
- Map card: full width. The map itself is a fixed 1100 x 650 box that scrolls horizontally
  when the card is narrower.
- Bottom row: Rules card `flex: 999 1 560px`, Details card `flex: 1 1 320px`; they wrap.
- Page background `#F3EFFA` with three large, very light paw prints (decoration only).

## 3. The routing map

All coordinates live in `MAP` in `src/lib/geometry.ts` (units: CSS px inside the 1100 x 650 box).

| Element | Geometry |
| --- | --- |
| Laptop ("You") | 60 px circle, right edge at x = 74, centre y = 336 |
| Trunk band | straight line (74, 336) → (250, 336) |
| Engine cat ("Rules") | 100 px lilac cat at left = 150, centred on y = 336; pink yarn ball at its lower right |
| Node cats | 84 px cats on a gentle arc: `x = 560 + 68·sin(π·t)`, `y = 88 … 584` evenly, `t = i / (n − 1)` |
| Node name tag | white pill above each cat: name (Fredoka 14) + latency (`42 ms`, tone ink colour) |
| Engine → node band | cubic Bézier from (250, 336) to the cat's left edge; a dotted idle track is always drawn underneath |
| Node → website band | cubic Bézier from the cat's right edge to (900, site y) |
| Website pills | 196 x 46 at x = 900, centres `y = 48 … 612` evenly; mini cat of the current node + host name |
| Plug dot | 12 px ring on the pill's left edge, in the node's tone colour (Rule mode only, shows it can be dragged) |
| Courier kittens | two per website, half a trip apart, moving laptop → engine → node → website |

Layer order, bottom to top: bands → couriers → laptop and engine → node cats → website pills →
drag preview. Couriers pass *behind* cats and pills, so they look like they go through them.

## 4. Visual encodings

All numbers are in `ENCODING` in `src/lib/encodings.ts`.

| Channel | Encodes | Rule |
| --- | --- | --- |
| Band stroke width | traffic (KB/s) on that segment | `2 + 28·√(kbps / 6000)`, max 34 px, hidden at 0 |
| Courier kitten size | traffic of its website | `16 + 22·√(kbps / 2800)`, clamped to 16–40 px |
| Courier kitten speed | latency of its node | `420 / (1 + ms / 60)` px/s; duration = path length ÷ speed |
| Colour of band, collar, `ms` text, plug | latency tone | fast `< 80 ms` green, ok `≤ 150 ms` orange, slow red |
| Closed eyes + floating "z" | node carries no website | node also fades to 65 % opacity |
| Opacity | focus | no focus: bands 0.42, couriers 1 · highlighted: bands 0.8, couriers 1 · others: bands 0.1, couriers 0.2 |

Latency tones:

| Tone | Main | Soft | Ink |
| --- | --- | --- | --- |
| fast | `#3FA57F` | `#E3F6EE` | `#1F6B50` |
| ok | `#F29A4A` | `#FFF0E1` | `#8A4A10` |
| slow | `#E2607A` | `#FFE8ED` | `#9A2340` |

Square-root scales keep small flows visible next to big ones. The trunk uses the total traffic.
Demo traffic wobbles by about ±15 % every 2.4 s; band widths and kitten sizes ease over 0.9 s.

## 5. Interactions

| Action | Result |
| --- | --- |
| Mode **Rule** | Rules decide every website's cat. |
| Mode **Global** | Every website goes through one cat. Clicking a cat picks that cat. |
| Mode **Direct** | Every website goes through DIRECT. |
| Outside Rule mode | Rule rows fade to 50 % and a pill says "Skipped · …"; dragging is off. |
| Click a website | Toggle focus on it: its band and kittens highlight, the matched rule row highlights, Details shows the website. |
| Click a cat | Toggle focus on it: all its websites highlight; Details shows the cat. |
| Show all | Clear focus. Details shows "Traffic by cat". |
| **Drag a website onto a cat** (Rule mode) | See below. |
| Details → Route via | Same as dragging, with buttons (keyboard friendly). |
| Rule row dropdown | Change that rule's cat. This moves every website the rule catches. |
| × on a custom rule | Remove it. |
| Test a domain | Normalises the input (scheme, path, port, case) and shows `#n TYPE → cat`. |
| Reset rules | Restore base rules and remove all custom rules. |
| Test latency | Demo only for now (button shows "Testing…"). |

**Drag to reroute**

1. Press on a website pill and move more than 6 px (shorter presses are clicks).
2. A dashed preview line follows the pointer from the pill's plug. Every cat shows a dashed
   drop ring; the cat within 72 px of the pointer grows to 1.12x with a solid ring, and the line
   snaps to it.
3. Drop on a cat: `rerouteSite()` adds `DOMAIN-SUFFIX,<host>` → that cat at the **top** of the
   rule list (dashed border, × to remove). It replaces any older custom rule for that website.
4. If the remaining rules already send the website to that cat, no rule is added (dragging a
   website back to its original cat removes its custom rule).

## 6. Rules

- Types: `DOMAIN-SUFFIX`, `DOMAIN-KEYWORD`, `GEOSITE` (small demo lists; `cn` also matches
  `*.cn`), `MATCH`.
- Effective order: custom rules (newest first), then base rules. First match wins; `MATCH` is last.
- Global and Direct modes skip rules, but the matched rule is still computed for display.
- Config line format (for a future export): `TYPE,value,Node name` and `MATCH,Node name`.

Rule-type chip colours: DOMAIN-SUFFIX lilac, DOMAIN-KEYWORD orange, GEOSITE green, MATCH grey
(`RULE_CHIP` in `src/theme.ts`).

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
| `--mc-surface` / `--mc-surface-2` | `#F6F2FD` / `#FBF9FE` | tiles, rows |

**Type**

- Fredoka 600–700: page title (34 px), card titles (22 px), numbers, cat names, labels on the map.
- Nunito 500–900: everything else (12–15 px).
- `ui-monospace`: rule values, the domain tester, rule labels in lists.

**Shapes:** cards radius 32 px, tiles 18 px, pills and buttons fully rounded, soft lilac shadows.

**Cats** (`components/Cat.tsx`, all parts in % of the cat's size, so any size works)

| Part | Shape |
| --- | --- |
| Ears | two triangles (`clip-path`), 38 % x 44 %, darker coat colour, pink inner ear |
| Head | 100 % x 84 % from 16 % down, radial gradient light → coat → dark |
| Eyes | 12 % x 15 % ovals at 47 % height; asleep: thin lines |
| Nose | small pink rounded triangle at 65 % |
| Whiskers | 4 lines (big cats only) |
| Collar + bell | collar in the node's latency colour, yellow bell (node cats) |
| Fur | SVG turbulence filter `#mc-fur` roughens the edges (off for mini cats) |

Coats (`FURS` in `src/theme.ts`): Tokyo = ginger, Hong Kong = grey, Singapore = Siamese
(blue eyes), US West = black (yellow eyes), DIRECT = white, rule engine and logo = lilac.

**Motion**

| Animation | Where | Timing |
| --- | --- | --- |
| Travel (`offset-path`) | courier kittens | per route, from latency |
| Hop | courier body | 0.32 s alternate |
| Blink | node, logo, engine eyes | 5 s |
| Breathe | logo and engine cat | 3.2 s |
| Float "z" | sleeping cats | 2.4 s |
| Dash | drag preview line | 0.7 s |

With `prefers-reduced-motion: reduce`, couriers are hidden, all loops stop, and the traffic
wobble is off.

## 8. Content and accessibility

- UI copy is **English only** and **short**: labels, not sentences. The legend is the only
  place that explains encodings.
- Colour is never the only signal: latency is also shown as text (`42 ms`) and as speed.
- Real `<button>`, `<select>`, `<input>`; `aria-pressed` on toggles, `aria-current` on the
  active nav item, `aria-label` on icon-only buttons and cats; targets at least 44 px.
- The rule list is an ordered list (`<ol>`), because order matters.

## 9. Data model

See `src/types.ts`:

- `ProxyNode { id, name, breed, fur, latencyMs }`
- `Site { id, host, baseKBps }`
- `Rule { id, type, value, target, custom?, siteId? }`
- `Mode = 'rule' | 'global' | 'direct'`, `Focus = { kind: 'site' | 'node', id } | null`

`deriveRouting()` turns state into a `RoutingView`: the effective rule list, one `SiteRoute`
per website (matched rule, node, traffic, positions) and one `NodeLoad` per cat.

## 10. Known limits

- Demo data only; traffic and latency are simulated.
- Only the Routing page exists; Proxies, Rules, Logs and Settings are placeholders.
- The map has a fixed size and scrolls on narrow screens.
- Custom rules are not saved between visits yet.
