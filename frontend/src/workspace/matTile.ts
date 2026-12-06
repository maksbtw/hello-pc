/**
 * PROTOTYPE — "Droga A": bake the cutting-mat grid once into a canvas instead of drawing
 * it with perfect CSS gradients. The lines get a little jitter and varying opacity so the
 * surface reads as a real, slightly worn mat rather than a flawless vector grid. One-time
 * cost at startup, no asset to download, deterministic from a seed.
 *
 * Even intersections: fine lines and bold lines are each drawn on their own layer at full
 * alpha, then that whole layer is composited at a low global alpha. Overlapping lines of
 * the same weight don't stack their alpha, so crossings no longer show bright dots. Butt
 * line caps (no round caps) keep the lines free of the little blobs that segmented drawing
 * produced before.
 *
 * The tile stays seamless because lines on the tile edges are kept exact (un-jittered);
 * only interior lines shift. Larger-scale, non-repeating wear (scratches, scuffs, stains,
 * uneven tone) lives in the per-cell decal layer (MatDecals) — that's what hides the
 * tile's repetition.
 */

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const UNIT = 22; // one grid unit (px)
const BOLD = 5; // bold line every 5 units -> 110px period
const TILES = 2; // 2x2 bold cells per tile -> 220px, so the wobble repeats less often
export const MAT_TILE_PX = UNIT * BOLD * TILES; // 220
export const MAT_BASE = '#285a46';

const LINE_RGB = '222,240,232';
const FINE_ALPHA = 0.1; // layer composited at this alpha
const BOLD_ALPHA = 0.24;

/** Draws one weight of grid line (fine or bold) onto its own transparent layer. */
function makeLineLayer(dev: number, scale: number, bold: boolean, rnd: () => number) {
  const layer = document.createElement('canvas');
  layer.width = layer.height = dev;
  const ctx = layer.getContext('2d');
  if (!ctx) return layer;
  ctx.lineCap = 'butt';

  const lines = MAT_TILE_PX / UNIT; // 10
  const drawAxis = (horizontal: boolean) => {
    for (let i = 0; i <= lines; i++) {
      if (i % BOLD === 0 !== bold) continue;
      const isEdge = i === 0 || i === lines;
      const offset = isEdge ? 0 : (rnd() - 0.5) * 1.5; // slight uneven spacing
      const pos = (i * UNIT + offset) * scale;
      // Full alpha inside the layer (so crossings don't stack); slight per-line variance
      // reads as worn ink once the whole layer is faded down.
      const a = 0.78 + rnd() * 0.22;
      ctx.strokeStyle = `rgba(${LINE_RGB},${a.toFixed(3)})`;
      ctx.lineWidth = ((bold ? 1.5 : 1) + (rnd() - 0.5) * 0.3) * scale;

      const seg = (from: number, to: number) => {
        ctx.beginPath();
        if (horizontal) {
          ctx.moveTo(from, pos);
          ctx.lineTo(to, pos);
        } else {
          ctx.moveTo(pos, from);
          ctx.lineTo(pos, to);
        }
        ctx.stroke();
      };

      // Fine lines occasionally have one worn gap; bold lines stay continuous.
      if (!isEdge && !bold && rnd() < 0.15) {
        const g0 = (0.3 + rnd() * 0.4) * dev;
        const glen = (5 + rnd() * 7) * scale;
        seg(0, g0);
        seg(g0 + glen, dev);
      } else {
        seg(0, dev);
      }
    }
  };

  drawAxis(false);
  drawAxis(true);
  return layer;
}

/** Returns a PNG data URL of one seamless, slightly-imperfect mat tile. */
export function makeMatTileDataUrl(seed = 0x5eed): string {
  if (typeof document === 'undefined') return '';
  const scale = 2; // render at 2x for crisp lines
  const dev = MAT_TILE_PX * scale; // 440
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = dev;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const rnd = mulberry32(seed >>> 0);

  ctx.fillStyle = MAT_BASE;
  ctx.fillRect(0, 0, dev, dev);

  const fine = makeLineLayer(dev, scale, false, rnd);
  const boldLayer = makeLineLayer(dev, scale, true, rnd);

  ctx.globalAlpha = FINE_ALPHA;
  ctx.drawImage(fine, 0, 0);
  ctx.globalAlpha = BOLD_ALPHA;
  ctx.drawImage(boldLayer, 0, 0);
  ctx.globalAlpha = 1;

  return canvas.toDataURL('image/png');
}
