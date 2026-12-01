# design/

`Main.dc.html` is the artboard from the Claude Design canvas where this UI was designed. It is
**v0.5**, the version the React app in `src/` implements. Kept for reference only:

- It needs the Design canvas runtime (`support.js`, `<x-dc>`, `<sc-for>`), so it does **not**
  run by itself in a browser. To look at the app, open `preview/index.html` instead.
- When the artboard and the app differ, `src/` and `docs/DESIGN.md` win.
- v0.6 (number-only gate badges, white group cards with a cushion) was explored on the canvas and
  not adopted; see docs/DESIGN.md §10.

Useful if you want to compare details such as colours, sizes or the cat shapes with the design.
