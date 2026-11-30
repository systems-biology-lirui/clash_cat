# AGENTS.md

Instructions for AI coding agents (Codex, GPT, Claude, …) working in this repository.

## What this project is

**Meow Clash** is a single-page React + TypeScript app that visualises how a Clash / mihomo
proxy routes websites. Proxy nodes are cats, websites are pills, and courier kittens carry the
traffic along yarn bands. It currently runs on demo data (`src/data/demo.ts`).

**Read [docs/DESIGN.md](docs/DESIGN.md) before changing anything visual. It is the spec.**
[docs/ROADMAP.md](docs/ROADMAP.md) lists the planned next steps.

## Commands

```bash
npm install
npm run dev         # http://localhost:5173
npm test            # vitest, must pass
npm run typecheck   # tsc --noEmit
npm run build       # typecheck + vite build into dist/
```

Before you finish a task, run `npm test` and `npm run build`, and fix anything that fails.

## Code map

```
src/types.ts            shared types (ProxyNode, Site, Rule, Mode, Focus, Point)
src/data/demo.ts        demo nodes, websites, base rules, GEOSITE lists
src/lib/rules.ts        Clash rule matching + rerouteSite() (pure)
src/lib/encodings.ts    traffic/latency -> band width, kitten size, kitten speed, colour
src/lib/geometry.ts     map coordinate system (1100 x 650) and every SVG path
src/lib/derive.ts       deriveRouting(): state -> RoutingView (what to draw)
src/state/reducer.ts    AppState + actions (used with useReducer in App.tsx)
src/hooks/useTicker.ts  demo traffic clock
src/components/         Cat, RoutingMap, RulesPanel, DetailsPanel, Sidebar, TopBar, StatsRow
src/theme.ts            cat coat palettes, accent and rule-chip colours
src/styles.css          all CSS, `mc-` prefix, design tokens in :root
design/Main.dc.html     original Claude Design artboard (reference, not built)
concept/                earlier 3D concept page (reference, not built)
```

Data flows one way: **reducer state → `deriveRouting()` → components.**
Components never decide routing themselves.

## Rules for changes

1. **UI copy is English only.** Do not add Chinese or other CJK text to the UI and do not add
   CJK web fonts. `src/App.test.tsx` checks this. Fonts: Fredoka (display) + Nunito (body).
2. **Keep UI text minimal.** No explanatory sentences or helper paragraphs in the interface.
   Prefer short labels, icons and the map legend.
3. **Keep the visual encodings** (see DESIGN.md §4):
   - yarn band width = traffic, courier kitten size = traffic (square-root scales)
   - kitten speed = node latency (lower latency → faster kitten)
   - colour of band, collar and `ms` label = latency tone (fast < 80 ms, ok ≤ 150 ms, slow)

   Change tuning numbers only in `ENCODING` in `src/lib/encodings.ts`.
4. **Positions come from `src/lib/geometry.ts`.** Don't hard-code map coordinates in components.
5. **Rule semantics stay Clash-like:** top to bottom, first match wins, `MATCH` is last. Rules
   created by dragging are `DOMAIN-SUFFIX,<host>` rules inserted at the very top.
6. **Pure logic lives in `src/lib`** and has unit tests. Add or update tests when behaviour changes.
7. **Accessibility:** real `<button>` / `<select>` / `<input>` elements, `aria-label` on
   icon-only buttons, touch targets ≥ 44 px, and respect `prefers-reduced-motion`
   (couriers hidden, no traffic wobble).
8. **Animation is plain CSS** (couriers use `offset-path`). Don't add animation, chart or UI
   libraries without a clear reason.
9. **Cats are CSS shapes** in `components/Cat.tsx`. Add new coats to `FURS` in `src/theme.ts`.
10. Don't commit `node_modules/` or `dist/`.

## Common tasks

- **Add a node, website or rule:** edit `src/data/demo.ts`. The layout adapts; it looks best
  with up to ~7 nodes and ~9 websites.
- **New rule type** (e.g. `IP-CIDR`): extend `RuleType` in `types.ts`, `ruleMatches()` in
  `lib/rules.ts`, add a chip colour in `RULE_CHIP` (`theme.ts`), and add tests.
- **Live data from mihomo:** follow docs/ROADMAP.md, step 1. Keep the demo data as a fallback
  when the core is not reachable.
