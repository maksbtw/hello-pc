---
name: PC Workshop
description: A camera over a worktable; every window is a physical object lying on a green cutting mat.
colors:
  cyanotype-spot: "#1e5d71"
  cyanotype-spot-deep: "#154a5b"
  red-pencil: "#c4412f"
  chalk-coral: "rgb(255 132 108 / 0.92)"
  slate-coral: "rgb(244 150 126 / 0.95)"
  cutting-mat: "#285a46"
  bond-paper: "#f4f5f1"
  paper-under: "#e8e9e4"
  print-ink: "#1f2427"
  print-ink-soft: "#4a5357"
  chalk-white: "rgb(236 246 250 / 0.85)"
  chalk-white-hi: "rgb(244 251 252 / 0.97)"
  slate-chalk: "rgb(242 245 243 / 0.92)"
  chrome-bg: "#09090b"
  chrome-panel: "#131316"
  chrome-text: "#ececef"
  chrome-text-bright: "#fafafa"
  chrome-text-muted: "#a1a1aa"
  pcb-green-ink: "#7fa592"
  lamp: "#c9daf2"
typography:
  display:
    fontFamily: "Outfit Variable, sans-serif"
    fontSize: "7.6cqw"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Cabinet Grotesk, sans-serif"
    fontSize: "4.4cqw"
    fontWeight: 500
    lineHeight: 1.42
  body:
    fontFamily: "Cabinet Grotesk, sans-serif"
    fontSize: "3.85cqw"
    fontWeight: 500
    lineHeight: 1.42
  label:
    fontFamily: "Cabinet Grotesk, sans-serif"
    fontSize: "max(11px, 2.85cqw)"
    fontWeight: 700
    letterSpacing: "0.09em"
  hand-title:
    fontFamily: "Architects Daughter, cursive"
    fontSize: "4.6cqw"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "0.02em"
  hand-body:
    fontFamily: "Architects Daughter, cursive"
    fontSize: "1.7cqw"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0.02em"
  chrome-label:
    fontFamily: "Cabinet Grotesk, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: "18px"
  mono:
    fontFamily: "Azeret Mono Variable, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "18px"
rounded:
  print: "0.6cqw"
  chrome-control: "15px"
  chrome-panel: "22px"
  pill: "999px"
spacing:
  sheet-top: "9.2cqh"
  sheet-side: "7.5cqw"
  row: "2.1cqw 1.2cqw"
  ruled-pitch: "7.4cqw"
  chrome-inset: "16px"
components:
  sheet-button:
    backgroundColor: "{colors.cyanotype-spot}"
    textColor: "{colors.bond-paper}"
    typography: "{typography.title}"
    rounded: "{rounded.print}"
    padding: "3.3cqw 4.2cqw"
  sheet-button-hover:
    backgroundColor: "{colors.cyanotype-spot-deep}"
    textColor: "{colors.bond-paper}"
  sheet-list-row:
    textColor: "{colors.print-ink}"
    typography: "{typography.title}"
    padding: "{spacing.row}"
  sheet-back-link:
    textColor: "{colors.cyanotype-spot}"
    typography: "{typography.label}"
    padding: "0.8cqw 1.4cqw 0.8cqw 0.6cqw"
  chrome-zoom-button:
    backgroundColor: "{colors.chrome-panel}"
    textColor: "{colors.chrome-text}"
    rounded: "{rounded.chrome-control}"
    size: "40px"
  chrome-nav-current:
    backgroundColor: "{colors.chrome-text-bright}"
    textColor: "{colors.chrome-bg}"
    typography: "{typography.chrome-label}"
---

# Design System: PC Workshop

## Overview

**Creative North Star: "The Camera Over the Worktable"**

The landing is a table seen from above. A green self-healing cutting mat fills the world, and every window is a real object lying on it: a cyanotype blueprint sheet (Start), a school slate with props (What's inside), and the 3D PC beside a clipboard holding a build sheet (Explore). The camera flies between fixed points on that table; it never scrolls a page. Each object is a still baked in a render lab under one shared studio light, and the live parts (text, links, marks, the 3D model) are HTML and SVG laid exactly over the still's flat writing area, sized in container units so they scale with the object.

Two hands write on the table. The printer sets reading text in black type and prints rules, boxes and labels in one spot ink, the blueprints' cyanotype blue. The pencil adds marks: white chalk-pencil on the dark surfaces, red pencil on white paper. Hand marks go through SVG filters that warp the stroke and break it on the surface's tooth, so they never read as vector lines.

Above the table floats a second, older layer: the app chrome (the map pill top right, the zoom buttons, the scroll hint). It is dark frosted glass from the earlier "PCB" system and is not part of the table. It is recorded here as it ships.

**Key Characteristics:**
- One key light from the top left; every baked and CSS shadow falls to the bottom right.
- Objects are baked stills; content is live HTML/SVG on top, positioned from the bake's JSON metadata.
- Cyanotype blue (#1e5d71) is the shared spot colour across sheet, slate props and clipboard.
- Red pencil is the hand's colour; on the clipboard it is only the visitor's marks.
- Chalk and pencil are SVG turbulence filters, not fonts or images.
- Sizes inside an object are in `cqw`/`cqh` of that object, with px floors only for legibility.

## Colors

A muted workshop palette: mat green underfoot, cyanotype blue as the one printed colour, chalk white and pencil red as the hand, black for reading.

### Primary
- **Cyanotype Spot Blue** (cyanotype-spot): the blueprints' blue, reused as a printer's spot ink. On the hero it is the sheet itself (baked into its textures); on the slate it is the half-unrolled blueprint prop; on the clipboard it prints every rule, checkbox, label, arrow, the "back" link and the solid way-on button. Tints of the same channels (rgb(30 93 113) at 0.07 to 0.4 alpha) make row hovers, hairline rules, ruled note lines, the scrollbar and text selection on paper.
- **Spot Blue Deep** (cyanotype-spot-deep): hover on the printed button only.

### Secondary
- **Red Pencil** (red-pencil): the pencil lying on the mat next to the slate, and on the clipboard the visitor's own marks: a tick in a visited part's box, a ring round the chosen reading level, and the keyboard focus outline on paper.
- **Chalk Coral** (chalk-coral) and **Slate Coral** (slate-coral): the same red pencil lifted for legibility on dark surfaces. On the cyanotype it draws the title's redline underline and the arrow in each hand-drawn button; on the slate it draws accent sketches, the "soon" note and the button arrow.

### Neutral
- **Cutting Mat Green** (cutting-mat): the table under everything, also the base colour before the mat tile loads.
- **Bond Paper** (bond-paper) and **Paper Under** (paper-under, plus #edeee9): the clipboard's sheets; the under-sheets peek out at the edges, slightly rotated.
- **Print Ink** (print-ink) and **Print Ink Soft** (print-ink-soft): all reading text on paper; soft for taglines and unchosen options.
- **Chalk White** (chalk-white, chalk-white-hi) and **Slate Chalk** (slate-chalk): the hand on the cyanotype and on the slate, at 0.8 to 0.97 alpha so the surface shows through.
- **Chrome neutrals** (chrome-bg, chrome-panel, chrome-text, chrome-text-bright, chrome-text-muted), **PCB Green Ink** (pcb-green-ink) and **Lamp** (lamp): the glass chrome layer and the global focus ring. Not used on table objects.

### Named Rules
**The One Spot Ink Rule.** A printed object uses black for content and the cyanotype blue for everything the form prints. No second printed colour.

**The Red Is the Hand Rule.** Red is never printed. It appears only as pencil strokes through a pencil filter; on paper it is the visitor's own marks.

## Typography

**Display Font:** Outfit Variable (sans-serif fallback)
**Body Font:** Cabinet Grotesk, scaled with `font-size-adjust: 0.56` (sans-serif fallback)
**Hand Font:** Architects Daughter (cursive fallback)
**Mono Font:** Azeret Mono Variable, contextual alternates off (journey/simulation windows)

**Character:** Printed objects speak in a sturdy geometric heading over a warm grotesk; chalk surfaces speak entirely in a draftsman's hand run through the chalk filter.

### Hierarchy
- **Display** (600, 7.6cqw, 1.08): the clipboard sheet's title ("Pick a part", the part name).
- **Title** (500, 4.4cqw): parts list rows; the printed button runs at 4.1cqw/600.
- **Body** (500, 3.85cqw, 1.42): sheet text; facts at 3.65cqw; notes in spot blue at max(12px, 3.5cqw).
- **Label** (700, max(11px, 2.85cqw), 0.09em, uppercase, spot blue): printed form field labels and section heads on the sheet ("Read as", "In short").
- **Hand Title** (400, 4.6cqw, 1.05): the hero title; the slate title runs at 4.4cqw, rotated -1.2deg.
- **Hand Body** (400, 1.7cqw, 1.35): hero description; slate section text at max(16px, 1.55cqw).
- **Chrome Label** (700, 14px/18px): the map pill's labels.

### Named Rules
**The Printed or Written Rule.** On a printed object, reading text is type and the hand appears only as marks. On a chalk surface everything is written in the hand face, filtered.

**The Legibility Floor Rule.** Container-unit sizes take a px floor where they would fall below reading size (`max(12px, 3.5cqw)`, `max(16px, 1.55cqw)`).

## Layout

The world is a 2D grid of cells, each exactly one viewport; the camera translates between them and nothing scrolls a cell (`overflow: clip`). Desktop only, 1280px and wider.

Inside a cell, an object is placed by fitting its baked still into a box clear of the map pill's column, then laying an absolutely positioned content box over the still's writing area using the normalised rects the bake writes (`explore-clipboard.json`, `about-slate.json`, `hero-paper.json`). That content box is a size container, so all type, rules, gaps and strokes inside are in `cqw`/`cqh`. The clipboard fills the window height up to 800px of image, keeps its right edge 196px from the window edge, and the 3D canvas ends 8px before the board so the model centres in the remaining room.

The clipboard sheet is a single column: 9.2cqh top, 7.5cqw sides, a ruled-lines block that fills leftover height at a 7.4cqw pitch, and the way-on button pushed to the bottom. The slate lays its sections on a three-column grid, each section nudged and rotated a degree or so, as chalk is.

### Named Rules
**The Scale With the Object Rule.** Anything inside an object is sized in that object's container units, so it scales with the still and stays registered to it.

## Elevation & Depth

Depth is physical, not UI. There is one key light (#fff3e2, positioned at x -900, y 820, z -520 in the paper, slate and clipboard labs: top left as seen from the camera), a soft overhead softbox, and VSM soft shadows. The object, its cast shadow on the mat, and its contact shadow are baked into the still. Live layers add only the shadows the bake cannot: stacked sheets on the clipboard, and the shading and shadow of a part sheet as it bends.

### Shadow Vocabulary
- **Sheet rest** (`box-shadow: 0.15cqw 0.35cqw 0.7cqw rgb(28 16 6 / 0.26), 0 0 0 0.5px rgb(28 16 6 / 0.08)`): a sheet lying on the stack.
- **Sheet under** (`box-shadow: 0.2cqw 0.4cqw 0.8cqw rgb(28 16 6 / 0.3)`): the sheets further down.
- **Sheet bending** (`.cb-curl-shadow`, a blurred gradient up to rgb(28 16 6 / 0.3)): under the lifted part of a turning sheet, on the sheet below; the bend itself darkens up to 0.5 as it turns from the key light.
- **Mat decal contact** (`filter: drop-shadow(0 1px 1px rgba(0,0,0,0.28))`): shavings, paper scraps, eraser on the mat.
- **Chrome glass** (`0 20px 52px -25px rgb(0 0 0 / 0.7)` plus inset 1px light edges, `backdrop-filter: blur(22px) saturate(1.2)`): app chrome only.

### Named Rules
**The One Key Light Rule.** Light comes from the top left. Every shadow on the table falls right and down; anything lifted is paler and casts further.

**The Baked Object, Live Surface Rule.** The object and its shadow are rendered once in the lab under the shared light; the page never fakes the object in CSS, and never bakes live content into the still.

## Shapes

Objects keep their real silhouettes: the torn and folded cyanotype, the pine-framed slate, the pale birch plywood board (lacquered, scuffed, dented, rubbed through at the edges) with a stamped steel clip that overhangs the paper (baked as a separate layer above the live sheets). Printed elements are square-cornered: 1 to 1.5px spot-blue rules and checkboxes, a near-square 0.6cqw button. Hand marks are open, round-capped strokes (a double-pass box round a chalk button, a loop round a slate drawing, a ring round a chosen option). Chrome uses soft rounded rectangles (15px controls, 22px panels) and a pill.

## Components

### Printed button (sheet button)
The way on, printed as a solid block of the spot blue on the sheet.
- **Shape:** near-square (0.6cqw).
- **Default:** spot blue fill, bond paper text, 600 weight, label left and the fly arrow right.
- **Hover / Focus:** fill deepens to spot blue deep; the arrow slides 0.6cqw in the flight direction (200ms, cubic-bezier(0.16, 1, 0.3, 1)). Focus is the red pencil outline.

### Parts list (printed table)
- **Style:** a 1.5px spot-blue top rule, hairline spot rules between rows, each row a checkbox, the name, and a spot-blue chevron.
- **Hover:** a 0.07 spot tint; the chevron slides 0.8cqw right. Hovering or focusing a row also lights the part in the 3D model.
- **Visited:** a red pencil tick drawn in the box.

### Choice field ("Read as")
A printed field: spot label, options in print-ink-soft, the chosen option in print ink with a red pencil ring drawn round it (320ms stroke draw). The same ring is the selection pattern for any one-of choice on paper.

### Hand-drawn button (paper link)
A button written in chalk on a dark surface: the word in the hand face, a double-pass chalk box always visible, and a coral arrow. Hover and focus brighten the strokes, wash the box at 0.14, and nudge the arrow down; press thickens the stroke. On the slate it uses the finer `chalk-board-fine` filter.

### Slate link
A chalk drawing with a name under it; hover or focus draws a chalk loop round it in two passes, and it erases back the way it came on leave.

### Signature: the page curl
A part's sheet bends like paper (PageCurl.tsx: 30 strips hinged one to the next, each a slice of the rendered sheet with its print). Only the bent part is strips; where the sheet lies flat, the real sheet shows, cut at the bend, so landing swaps nothing. The print fades as the paper lifts (to 8% by about 43°) and inks back in as it lies down, so the bend reads as plain paper catching light, never as squashed text. Opening, it unrolls down from the clip onto the stack (720ms, quad ease-out); closing, its bottom lifts first and the curl rolls up to the clip, where it stands edge-on and fades (560ms, quad ease-in-out). Under reduced motion it lands in 1ms. Focus moves to the new sheet's title, and back to the part's row on close.

### Chrome (glass layer)
- **Map pill:** a 22px glass panel top right holding the window map; the current window is a bright tile with a lamp glow.
- **Zoom buttons:** 40px glass squares, 15px corners, text turning PCB green ink on hover.
- **Focus:** global 2px PCB green ink outline, 2px offset.

## Do's and Don'ts

### Do:
- **Do** bake every new table object in the render lab with the shared key light (#fff3e2 at -900, 820, -520) and export its writing area as normalised JSON for the page to lay content on.
- **Do** size everything inside an object in its container units, with a px floor where text would drop below reading size.
- **Do** print forms in the cyanotype spot blue and set content in print ink (#1f2427).
- **Do** draw the visitor's marks on paper in red pencil (#c4412f) through the pencil filter, and lift red to coral on dark surfaces.
- **Do** render chalk and pencil with the turbulence filters (`#chalk`, `#chalk-board`, `#chalk-board-fine`, `#cb-pencil`) rather than textured images or brush fonts on printed type.
- **Do** cast live shadows to the bottom right, larger and fainter as an object lifts toward the light.

### Don't:
- **Don't** build a table object out of frosted glass; glass is the chrome layer only.
- **Don't** add a second printed colour to a sheet, or print in red.
- **Don't** set reading text in the hand face on a printed object.
- **Don't** fake a baked object's body or its mat shadow in CSS.
- **Don't** size type or rules inside an object in fixed px except as a legibility floor.
