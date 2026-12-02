# AGENTS.md

Instructions for AI coding agents (Codex, GPT, Claude, …) working in this repository.

Keep edits, reviews, previews and commits local. Publishing to GitHub requires a new
explicit request from the user.

## What this project is

**Meow Clash** is a single-page React + TypeScript app that visualises how a Clash / mihomo
proxy routes websites. Proxy nodes are cats, policy groups are baskets, rules are numbered gates,
websites are pills, and courier kittens carry the traffic along yarn bands. It currently runs on
demo data (`src/data/demo.ts`).

It is **Meow-first**: the map is the interface, and every gesture on it means exactly one Clash
change. **Read [docs/DESIGN.md](docs/DESIGN.md) before changing anything. §0–§1 are the concept,
the rest is the spec.** [docs/ROADMAP.md](docs/ROADMAP.md) has the architecture and next steps.

- **[docs/ASSETS.md](docs/ASSETS.md) is the asset catalog:** cats, colours, icons, CSS building
  blocks and map components. Reuse them; don't recreate them.
- **Task briefs live in [docs/tasks/](docs/tasks/).** If a PR comment points you to a brief,
  follow it, and ask in the PR when something is unclear instead of guessing a new design.

## Commands

```bash
npm install
npm run dev           # http://localhost:5173
npm test              # vitest, must pass
npm run typecheck     # tsc --noEmit
npm run build         # typecheck + vite build into dist/
npm run preview:html  # rebuild preview/index.html (single-file preview)
```

Before you finish a task, run `npm test` and `npm run build`, and fix anything that fails.
If you changed anything visible, also run `npm run preview:html` and commit `preview/index.html`.

## Code map

```
src/types.ts              shared types (ProxyNode, ProxyGroup, PolicyId, Site, Rule, Mode, Highlight, Focus)
src/data/demo.ts          demo cats, groups, selected members, websites, base rules, GEOSITE lists
src/lib/rules.ts          Clash rule matching, resolvePolicy(), rerouteSite(), shortRuleValue() (pure)
src/lib/policies.ts       policy ids/names, nodeForPolicy() (selected member or DIRECT)
src/lib/encodings.ts      traffic/latency -> band width, kitten size/speed, signal bars, rim position
src/lib/geometry.ts       map coordinates (MAP), basket/gate layout, every SVG path, hitPolicy()
src/lib/derive.ts         deriveRouting(): state -> RoutingView (routes, policies, gates, pills, couriers)
src/lib/highlight.ts      what is lit (hover > focus; nothing while dragging)
src/state/reducer.ts      AppState + actions (useReducer in App.tsx)
src/hooks/useTicker.ts    demo traffic clock
src/components/           Cat, RoutingMap, RulesPanel, DetailsPanel, Sidebar, TopBar, StatsRow, icons
src/components/map/       map layers: Bands, Couriers, Baskets (+ MemberHeads), PolicyCats, RuleGates, SitePills, Legend
src/theme.ts              cat coats (FURS), identity colours (COAT_COLORS), rule-chip colours
src/styles.css            all CSS, `mc-` prefix, design tokens in :root
scripts/build-preview.mjs inlines dist/ into preview/index.html
preview/index.html        generated single-file preview (commit it, never edit by hand)
fixtures/                 fake sample data for tests (sample-config.yaml); never real configs
docs/ASSETS.md            asset catalog (what to reuse)
docs/tasks/               task briefs
design/Main.dc.html       Claude Design artboard of v0.5 (reference, not built)
concept/                  earlier 3D concept page (reference, not built)
```

Data flows one way: **reducer state → `deriveRouting()` → components.**
Components never decide routing themselves.

## Rules for changes

1. **Meow-first.** A new feature starts as a gesture or a visual on the map (DESIGN.md §0, "three
   depths"); panels add precision and keyboard access. Each gesture maps to one Clash concept —
   add it to the gesture table in DESIGN.md §5.
2. **Clash semantics stay real:** rules top to bottom, first match wins, `MATCH` last. A rule's
   target is a policy (group id or `direct`), never a single node. Rules created by dragging are
   `DOMAIN-SUFFIX,<host>` rules inserted at the very top.
3. **UI copy is English only and minimal.** No CJK text or CJK web fonts in the UI
   (`src/App.test.tsx` checks this). Short labels, no helper paragraphs. Fonts: Fredoka + Nunito.
   User data is different: node and group names from a config often contain CJK or emoji. Show
   them as they are (system font fallback); don't translate or strip them.
4. **Keep the visual encodings** (DESIGN.md §4):
   - band width = traffic, **linear**, so stacked bands add up (in = out at every cat)
   - courier kitten size = traffic (square root); kitten speed = latency of the cat
   - latency also = signal bars and place on the basket rim (left = faster)
   - colour = which cat (`COAT_COLORS`), dashed = DIRECT

   Change tuning numbers only in `ENCODING` (`src/lib/encodings.ts`). If you change
   `ENCODING.trip.travelShare`, update the `mc-trip` / `mc-arrive` keyframes too.
5. **Positions come from `src/lib/geometry.ts`.** Don't hard-code map coordinates in components.
6. **Pure logic lives in `src/lib`** and has unit tests. Add or update tests when behaviour changes.
7. **Accessibility:** real `<button>` / `<select>` / `<input>` elements, `aria-label` on icon-only
   buttons and map objects, touch targets ≥ 44 px (rim heads are the documented exception), a
   panel alternative for every drag, and respect `prefers-reduced-motion`.
8. **Calm motion.** Animation is plain CSS (couriers use `offset-path`, bands morph with the `d`
   property). Keep the trip/rest rhythm and the motion budget; don't add animation, chart or UI
   libraries without a clear reason.
9. **Cats are CSS shapes** in `components/Cat.tsx`. Add new coats to `FURS` and `COAT_COLORS`.
10. **Privacy: this repository is public.** Never commit secrets (mihomo `secret`, subscription
    URLs) or a real config; use `fixtures/` with fake data. A user's config is read in the
    browser only: keep just the fields that are drawn, never send it anywhere, never store the
    raw text. Don't commit `node_modules/` or `dist/`.
11. **Design changes:** v0.5 is the reference. v0.6 (number-only gates, white group cards) was
    tried and not adopted (DESIGN.md §10). Propose look changes as small variations of v0.5.

## Common tasks

- **Add a cat, group, website or rule:** edit `src/data/demo.ts`. The layout adapts; it looks
  best with up to 3–4 groups and ~15 websites (extra websites go into "+N more").
- **New rule type** (e.g. `IP-CIDR`): extend `RuleType` in `types.ts`, `ruleMatches()` and
  `shortRuleValue()` in `lib/rules.ts`, add a chip colour in `RULE_CHIP` (`theme.ts`), and add tests.
- **Live data from mihomo:** follow docs/ROADMAP.md, step 1. Keep the demo data as a fallback
  when the core is not reachable.
