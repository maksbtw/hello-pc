# Slate lab

Renders landing window 2's school slate lying on the mat, lit like the hero's sheet: a worn
pine frame, a wiped slate (eraser haze, ghosts of old lessons, chalk dust, a couple of chips),
a white chalk stick on the bottom rail, a coral stub and a felt eraser on the slate; on the mat
to its left, the hero's blueprints (two rolled, one half unrolled under the frame) and its red
pencil. Textures
are procedural and seeded, so every render is identical. Not part of the app build.

Nothing on the slate moves, so the page only loads the still; the chalk writing and drawings
are live text and SVG on top of it (`src/points/Tour.tsx`).

## Regenerate

1. Start the `lab` launch config and open http://localhost:5180/slate/ (`?guides` outlines
   the board and its writing area).
2. Click **save** (or `exportAll()` in the console). Writes:
   - `public/hero/slate.webp`: the still the page shows.
   - `src/points/about-slate.json`: image aspect, the board's rect and its writing area,
     normalised to the image; tilt.

## Options (URL parameters)

- `exp` exposure (1.5) · `key` key light (2.1) · `kx`/`ky`/`kz` key position · `env` (0.8)
- `shadow` cast shadow opacity (0.5) · `soft` its blur (10) · `ao` contact shadow (0.32)
- `bump` slate tooth (0.5) · `ghost` old writing's opacity (0.1) · `ppm` texture px per mm (2.5)
- `px` how far left of the frame the blueprints lie (110)
- `tilt` degrees (0.9) · `rw` render width (3200) · `ow` still width (2600) · `q` webp quality (0.86)
