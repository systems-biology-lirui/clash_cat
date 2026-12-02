# Asset catalog

Everything visual in Meow Clash is built from the pieces below. **Reuse them; don't recreate
them.** If something is missing, add it *here and in the same style* (same file, same naming,
same sizes) instead of inventing a parallel look. The rules behind these pieces are in
[DESIGN.md](DESIGN.md) §4 and §7.

## Cats — `src/components/Cat.tsx`

```tsx
<Cat fur size mini sleeping collar whiskers blush glasses blink className style />
```

| Where | Recipe |
| --- | --- |
| Awake cat on the map (56 px) | `<Cat fur={node.fur} size={56} whiskers blink collar={COAT_COLORS[node.fur].band} sleeping={!busy} />` |
| Head on a basket rim (20 px) | `<Cat fur={node.fur} size={20} mini sleeping={!selected} />` inside a 28 px `.mc-head` button |
| Courier kitten (16–40 px) | `<Cat fur={fur} size={size} mini style={{ width: '100%', height: '100%' }} />` inside `.mc-courier__body`, plus `.mc-courier__yarn` |
| Rules cat (80 px) | `<Cat fur="lilac" size={80} whiskers blush glasses blink className="mc-breathe" />` plus `.mc-rulecat__yarn` |
| List and button icons (24–32 px) | `<Cat fur={fur} size={24} mini />` |
| Details header (60 px) | `<Cat fur={fur} size={60} blink collar={COAT_COLORS[fur].band} />` |

- Never draw cats with emoji, images or new SVGs. A cat is always `<Cat>`.
- `mini` for anything under ~32 px (no fur filter, no whiskers).
- Sleeping (closed eyes) = not selected, or no traffic. Add the floating `z` (`.mc-pcat__z`) only
  on 56 px cats.
- A new coat = one entry in `FURS` **and** one in `COAT_COLORS` (`src/theme.ts`), in the same soft
  palette. White is reserved for DIRECT, lilac for the Rules cat and the logo.
- Config adds `cream`, `sage`, `rose` and `sky` to keep the sample cats distinct. Each has at least
  4.5:1 contrast between its ink and soft tones.

## Colours — `src/theme.ts` and `:root` in `src/styles.css`

| Name | What it is for |
| --- | --- |
| `FURS[fur]` | coat palette of a cat (fur, dark, light, eye, inner, whisker, ring) |
| `COAT_COLORS[fur]` | identity colour of a cat: `band` (bands, collar, dots), `soft` (icon backgrounds), `ink` (text and icons on soft) |
| `WICKER` | basket rim stripes, rim track, group pill text |
| `RULE_CHIP[type]` | rule-type chips and gate numbers |
| `ACCENTS` | stat tiles and sidebar paws |
| `--mc-bg`, `--mc-card`, `--mc-ink`, `--mc-muted` | page, cards, text, secondary text |
| `--mc-accent`, `--mc-accent-soft`, `--mc-accent-faint` | selection, primary button, lit backgrounds |
| `--mc-line`, `--mc-line-strong`, `--mc-line-accent` | borders |
| `--mc-surface`, `--mc-surface-2` | tiles, rows, baskets |
| `--mc-wicker-light`, `--mc-wicker-dark`, `--mc-wicker-ink` | basket stripes |
| `--mc-danger` | inline Config file and domain errors |

No new hex colours in components. If you need one, add a token or a theme entry first.
DIRECT is always the white coat with dashed bands (`stroke-dasharray: 8 6`).

## Icons — `src/components/icons.tsx`

`Paw`, `LaptopCat`, `SignalBars`, `SiteIcon` (kinds: `ai`, `code`, `paper`, `video`, `music`,
`chat`, `shop`, `more`, `less`), `ArrowIcon`, `CloseIcon`, `SearchIcon`, `WidthIcon`,
`BasketIcon`, `DashedIcon`, `DragIcon`.

Style for new icons: 24 px `viewBox`, stroke 2 (2.5 for arrows), round caps and joins, no fill,
`aria-hidden="true"`. Add them to this file; no icon libraries.

## UI building blocks — `src/styles.css`

| Class | What |
| --- | --- |
| `mc-card`, `mc-card__head`, `mc-card__tools` | white card, radius 32, soft lilac shadow |
| `mc-h2` (`--sm`, `--spaced`) | card titles (Fredoka) |
| `mc-btn` + `--primary` / `--ghost` / `--sm` | buttons, at least 44 px tall |
| `mc-icon-btn` | 44 px round icon button |
| `mc-pill` (`--wicker`, `--muted`), `mc-tag` | small labels; `--muted` for secondary notes such as "2 samples skipped" |
| `mc-tiles`, `mc-tile` (`--wide`) | number tiles in Details |
| `mc-list-btn` (`--tall`, `--short`) | clickable list rows |
| `mc-member` | group member row (52 px) with "In use" `mc-tag` |
| `mc-route` | pill button with a mini cat ("Route via") |
| `mc-select`, `mc-search` (+ `__input`) | form controls |
| `mc-rule` (+ `__index`, `__type`, `__value`, `__target`, `__hits`), `mc-dot` | rule rows |
| `mc-toast`, `mc-toast__btn` | status line with Undo |
| `mc-empty` | empty state text |
| `mc-legend`, `mc-legend__item` | legend under a map |
| `mc-subhead`, `mc-eyebrow`, `mc-muted`, `mc-small`, `mc-bold`, `mc-strong` | text helpers |
| `mc-stack` (`--sm`, `--lg`), `mc-row`, `mc-grow` | layout helpers |

Map layers: `mc-map`, `mc-layer`, `mc-band`, `mc-track`, `mc-basket` (+ `__name`, `__wicker`),
`mc-head`, `mc-pcat` (+ `__tag`, `__cat`, `__ring`, `__z`), `mc-gate` (+ `__num`, `__value`,
`__port`), `mc-site` (+ `__plug`, `__icon`, `__host`, `__rate`), `mc-courier*`, `mc-laptop`,
`mc-rulecat`, `mc-map-label`.

## Map components — `src/components/map/`

`MapBands`, `Couriers`, `Baskets` + `MemberHeads`, `PolicyCats`, `RuleGates`, `SitePills`,
`MapLegend` + `DragPreview`. They draw a `RoutingView` from `deriveRouting()`
(`src/lib/derive.ts`). For a new data source, produce the same shapes (or a small sibling view
type) and reuse these components; don't fork them into look-alikes.

Config shares these map layers and `MapOrigin`. The closed `mc-cat-flap` uses the wicker palette.
Its band uses muted wicker ink and a short `2 6` dash to distinguish it from cat colors and DIRECT.
Nested group chips use a mini cat on a striped wicker circle. A dashed outline marks an automatic
chain or an unloaded provider. The `mc-config-courier` variation plays one existing `mc-trip` cycle.

Fredoka and Nunito use the Latin variable WOFF2 files from Fontsource (SIL OFL). The standalone
preview inlines them and includes both license notices. Other scripts and emoji use system fonts.

Live uses `mc-dialer-edge` to connect resolved cats on the map. Its chevron points from
the entry towards the exit. Config and unresolved Live chains use `mc-replay-hop` for incoming-band chips with 24 px mini Cats, ordered
from the entry dialer to the exit. Its tooltip and accessible name identify the hop and any automatic pick. The
outline is dashed for automatic or unresolved hops. Unresolved hops show `?`.
The replay timeline reuses `mc-btn` and `mc-segmented` with a native range input.

## Motion — `src/styles.css`

`mc-trip` (kitten trip: travel 45 %, rest 55 %), `mc-arrive` (pill bounce), `mc-hop`,
`mc-breathe`, `mc-blink`, `mc-z`, `mc-dash`. Everything stops under
`prefers-reduced-motion: reduce`. No animation libraries.

## Look references

- `preview/index.html`: the current app in one file (double-click to open).
- `design/Main.dc.html`: the v0.5 artboard (reference only, does not run by itself).
- [DESIGN.md](DESIGN.md) §3 (map geometry) and §7 (visual language).
