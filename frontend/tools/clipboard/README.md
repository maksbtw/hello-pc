# Clipboard lab

Renders landing window 3's clipboard lying on the mat, lit like the hero's sheet: a pale birch
plywood board (lacquered, scratched and dented, rubbed through at the edges), a stamped steel clip (riveted base, rolled hinge, jaw, lever) and a stack of
bond paper: pressed flat under the clip, a slow cockle below, the bottom right corner rolled up.
Textures are procedural and seeded, so every render is identical. Not part of the app build.

The top sheet is live HTML (`src/explore/PartPanel.tsx`), so the board (with the sheets under it)
and the clip are baked as two layers in the same frame and the page puts its sheets between
them. The top sheet is rendered on its own, with the shadow it casts, and the page uses that
render as each of its sheets, the print multiplied into it.

## Regenerate

1. Start the `lab` launch config and open http://localhost:5180/clipboard/ (`?guides` outlines
   the board and the paper, `?bg` lays it on a mat green to judge the shadows).
2. Click **save** (or `exportAll()` in the console). Writes:
   - `public/hero/clipboard.webp`: the board and its shadow on the mat.
   - `public/hero/clipboard-clip.webp`: the clip and its shadow on the paper.
   - `public/hero/clipboard-paper.webp`: the top sheet, rendered, and its shadow, with a bleed
     round it.
   - `src/points/explore-clipboard.json`: image aspect, the board's rect and the paper's,
     normalised to the image, the top of the clip (it overhangs the board) and the shadow's bleed.

## Options (URL parameters)

- `exp` exposure (1.5) · `key` key light (2.1) · `kx`/`ky`/`kz` key position · `env` (0.8)
- `shadow` board's cast shadow opacity (0.5) · `clipshadow` clip's (0.42) · `soft` blur (8)
- `ao` contact shadow under the board (0.4) · `lipao` under the clip's jaw (0.35)
- `metal` the steel's metalness (0.9) · `steelenv` its reflections (1.1) · `ppm` board texture px per mm (5) · `pppm` paper's (3.6)
- `roll` how far in from the corner the roll starts, mm (34) · `rollr` its radius (14)
- `cockle` the waves (1.1) · `tooth` paper bump (0.6) · `pr`/`pg`/`pb` the paper's colour
- `sheetshadow` the top sheet's shadow (0.22) · `under` the paper's brightness (1.2)
- `wr`/`wg`/`wb` the wood's colour · `lr`/`lg`/`lb` its grain lines' · `grain` their strength (0.3)
- `wear` the marks' seed (24) · `scratches` (420) · `gouges` (7) · `dents` (34) · `dent` their depth (1.2)
- `rw` render width (2000) · `ow` still width (1000) · `q` webp quality (0.92) · `pq` paper's (0.9)
