# Handoff: hero PC drawing

State as of 2026-12-06 (Anton). Nothing is committed. The working tree holds all of the work below. Delete this file once you've read it; it isn't part of docs/.

## Rules that bite

- Never commit or push. When work is done, reply with a one-line commit message only. Never disable git signing.
- "Check what we have" means report only, no edits.
- Everything is in English. Desktop only (≥1280px). No brand models or logos (PRODUCT.md).
- A frontend task is done only when `npm run build` passes in `frontend/` (AGENTS.md).
- Read AGENTS.md, README.md and docs/ before starting.

## What was built

The start page hero is a cyanotype sheet with a hand-drawn PC (`frontend/src/points/`):

- `PcDrawing.tsx`: the drawing, about 800 lines. The strokes come from `pc-drawing.json`.
  - **The build:** construction lines and the case draw on. Then each part is drawn outside the case and slides in. Its hidden edges show as dashes, which fade as it settles. Dimensions go on last.
  - **Hover:** the rest of the drawing dims (`.pcd-dim` opacity). The part slides partway out with its hidden edges dashed, and a note is written to the left with a leader line to the part.
  - **Switching parts:** the old part slides back on track 2 while the new one comes out on track 1. Its note rubs out (`sendBack`, `rubOut`). A third part hovered quickly is queued (`next`).
  - **Auto mode:** after the build, the parts are shown in turn: motherboard, cooler, GPU, PSU. Each stays out `HOLD` = 4200ms.
  - **Manual mode:** hovering a part takes over. Auto resumes `IDLE` = 6000ms after the pointer leaves the parts. There is no mode icon; the user asked to remove it.
  - **Reduced motion:** the drawing shows built and still, with no hover and no auto.
  - The build plays once per page load (module-level `built` flag).
- `heroPaper.css`: the sheet, links, drawing and note styles.
- `ChalkFilter.tsx`: the SVG chalk filter. `PaperLink.tsx`: a chalk link with a pencil loop on hover. `sheetReady.ts`: waits for the sheet before the drawing plays.
- `frontend/tools/lineart/`: the line-art lab, which generates `pc-drawing.json` from the 3D models.
  - It does hidden-line removal and cover regions, including `edgeDepth` for edge-on faces.
  - Its Catmull-Rom curves have their handles limited to stop overshoot, and strokes are split at corners.
  - To regenerate: open the lab at `localhost:5180/lineart/` and press `#save`, which writes `pc-drawing.json`.

## Hard-won rules, don't undo

- `BIG` must stay a tight box. When it was huge, Chrome dropped parts for whole frames while one slid, which looked like a flashing siren.
- Dim the rest as one group (`.pcd-dim`), never with per-slot opacity, which composites each slot every frame (15–20fps).
- Leave `.pcd-rest` (construction lines and dimensions) unclipped. Clipping those long lines every frame stutters.
- Use clip paths, not masks.
- Stray lines on the GPU or case top were curve overshoot from the lab, not mask bugs.

## Known leftovers

- The leak checker flags two small one-frame artifacts. One is on the motherboard hover, at a PCIe slot edge, and looks legitimate. The other is on the cooler hover, a motherboard spot that predates this work.
- `frontend/tools/lineart/main.ts` isn't prettier-clean.
- `npm run build` passes, with only the usual chunk-size warning for three.js.

## Verify

- Dev server: `localhost:5174`, at a 1440×900 viewport. Builds are slower when the preview pane is hidden.
- The test scripts used are in the old session scratchpad and may be gone: frame timing, a CDP screencast check for flashes, a Playwright clock and the leak checker.

## Suggested commit message for everything

```
feat: Hand-drawn PC on the hero sheet: build animation, hover notes, auto tour, chalk links; docs in English
```
