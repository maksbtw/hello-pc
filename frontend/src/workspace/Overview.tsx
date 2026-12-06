import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { POINTS, type Point } from './points';
import { EASING } from './geometry';
import { MAT_TILE_PX } from './matTile';
import './overview.css';

/**
 * PROTOTYPE: the map as the camera lifting off the table (README: Navigation).
 *
 * Opening it (the minimap, URL + `?map`) pulls the camera up and the whole table shows, every
 * screen lying in its cell: a prerendered shot of its content on a transparent page (npm run
 * overview:shots) on the same mat, lined up with the real one, so the camera moves between the
 * real table and this one without a seam. (The mess on the mat isn't copied: it fades out as
 * the camera lifts and back in when it lands.)
 *
 * The screen you lift off is the real one (the live cell), shrinking into its cell in step
 * with the camera. Picking another screen mounts that one live at once, lying in its cell
 * under its shot; the camera dives into it and, as soon as it's in (3D included), the shot
 * fades off it while it's still small, so the shot never has to match the real screen at full
 * size (it was taken at another window size). Escape, a click on the mat or on the screen
 * you came from, or Back, drop the camera back.
 *
 * What moves stays cheap at any zoom: the live cells and each shot are layers of their own,
 * moved by transform (a shot is one texture, never re-rasterized), and the mat is the mat tile
 * as a background of one viewport-sized element, sized and shifted with the camera. Nothing
 * table-sized is ever rasterized at a zoom.
 *
 * Geometry is in viewport units (one cell = one viewport). On this layer the table is laid out
 * at scale M; the "camera" is a rectangle on the layer, from one cell (on a screen) to the
 * whole layer (lifted).
 */

const xs = POINTS.map((p) => p.pos[0]);
const ys = POINTS.map((p) => p.pos[1]);
const MIN_X = Math.min(...xs);
const MAX_Y = Math.max(...ys);
const COLS = Math.max(...xs) - MIN_X + 1;
const ROWS = MAX_Y - Math.min(...ys) + 1;

/**
 * The table's scale on this layer, the strip under each row where its names are written (the
 * cells lie edge to edge on the real table, so there's no room for a name under a screen
 * otherwise), and where the points' bounds start. Fractions of the viewport.
 */
const G = 0.05;
const M = Math.min(0.94 / COLS, 0.88 / ROWS - G);
const P = M + G;
const OX = (1 - COLS * M) / 2;
const OY = (1 - ROWS * P) / 2 + 0.01;

type Rect = { x: number; y: number; c: number };
const FULL: Rect = { x: 0, y: 0, c: 1 };

/** A point's cell on this layer. */
const slotOf = (p: Point): Rect => ({ x: OX + (p.pos[0] - MIN_X) * M, y: OY + (MAX_Y - p.pos[1]) * P, c: M });

const pct = (v: number) => `${(v * 100).toFixed(4)}%`;

type Spot = { x: number; y: number };

/**
 * Where the mat's top-left corner lies on this layer so that, round point `p`'s cell, it lines
 * up with the real mat (MAT_AREA starts a cell left of and above the points). The rows' name
 * strips make that differ a little from point to point; a dive slides it from one to the other.
 */
const matOrigin = (p: Point): Spot => {
  const s = slotOf(p);
  return { x: s.x - (p.pos[0] - MIN_X + 1) * M, y: s.y - (MAX_Y + 1 - p.pos[1]) * M };
};

/**
 * The far-off grid, drawn like the mat itself at a tenth of its density: faint lines on every
 * second bold line of the mat, bold ones on every tenth (the tile has bold lines every half of
 * it). Both are real lines of the mat, so the grid stays the same as it changes.
 */
const FAR_FAINT_PX = MAT_TILE_PX;
const FAR_BOLD_PX = MAT_TILE_PX * 5;

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The mat seen through `cam`, on a viewport of w × h px. Far off, the tile's lines get a few
 * pixels apart and shimmer as they move, so the tile fades out as it shrinks into the far-off
 * grid, drawn crisp at one pixel (a map's level of detail).
 */
const matAt = (cam: Rect, o: Spot, w: number, h: number) => {
  // A size and a position per background layer (an animation doesn't repeat the list).
  const at = (tiles: number[]) => {
    const pos = `${((o.x - cam.x) / cam.c) * w}px ${((o.y - cam.y) / cam.c) * h}px`;
    return {
      backgroundSize: tiles.map((t) => `${(t * M) / cam.c}px ${(t * M) / cam.c}px`).join(', '),
      backgroundPosition: tiles.map(() => pos).join(', '),
    };
  };
  const fine = smoothstep(6, 12, ((MAT_TILE_PX / 10) * M) / cam.c);
  return {
    fine: { ...at([MAT_TILE_PX]), opacity: fine },
    // Bold lines (2 layers: across, down), then faint ones, as in .ov-mat-grid.is-coarse.
    coarse: { ...at([FAR_BOLD_PX, FAR_BOLD_PX, FAR_FAINT_PX, FAR_FAINT_PX]), opacity: 1 - fine },
  };
};

/** The layer as seen through camera rectangle `cam`. */
const layerTf = (cam: Rect) => `translate(${pct(-cam.x / cam.c)}, ${pct(-cam.y / cam.c)}) scale(${1 / cam.c})`;

/**
 * A live cell lying in `slot`, seen through `cam`. `shift` moves it from its own place on the
 * real table to the cell this layer sits on (the one the camera lifted off), in cells.
 */
const cellTf = (slot: Rect, cam: Rect, shift: [number, number]) =>
  `translate(${shift[0] * 100}%, ${shift[1] * 100}%) ` +
  `translate(${pct((slot.x - cam.x) / cam.c)}, ${pct((slot.y - cam.y) / cam.c)}) scale(${slot.c / cam.c})`;

/**
 * The camera from `a` to `b`, sampled: the size changes geometrically (a zoom reads as even
 * speed that way) and the position follows the size, so the spot being zoomed on stays put.
 */
function cameraPath(a: Rect, b: Rect, n = 30): Rect[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const c = Math.exp(Math.log(a.c) + (Math.log(b.c) - Math.log(a.c)) * u);
    const k = a.c === b.c ? u : (c - a.c) / (b.c - a.c);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, c };
  });
}

const DURATION = 850;

/** The prerendered shot of a point's content (npm run overview:shots). */
export const miniatureOf = (p: Point) => `/overview/${p.path.replace(/^\//, '')}.webp`;

/** Fetch every shot ahead, while nothing else is going on, so the table is all there. */
export function preloadMiniatures() {
  const go = () =>
    POINTS.forEach((p) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = miniatureOf(p);
    });
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 });
  else setTimeout(go, 1500);
}

/** Each zone's chalk frame round its points' cells, and on which side its name is written. */
const ZONES = (['landing', 'journey', 'components', 'peripherals'] as const).map((zone) => {
  const ps = POINTS.filter((p) => p.zone === zone);
  const zx = ps.map((p) => p.pos[0]);
  const zy = ps.map((p) => p.pos[1]);
  return {
    zone,
    name: zone === 'journey' ? 'main journey' : zone,
    below: zone === 'journey',
    style: {
      left: pct(OX + (Math.min(...zx) - MIN_X) * M),
      top: pct(OY + (MAX_Y - Math.max(...zy)) * P),
      width: pct((Math.max(...zx) - Math.min(...zx) + 1) * M),
      // Down to the bottom row's names.
      height: pct((Math.max(...zy) - Math.min(...zy) + 1) * P),
    },
  };
});

export type OverviewPhase = 'open' | 'closing' | 'diving' | 'landed';

export default function Overview({
  current,
  phase,
  diveTo,
  ready,
  matTile,
  getCell,
  onClose,
  onDive,
  onClosed,
  onDived,
  onGone,
}: {
  /** The point the camera lifts off (and drops back on). */
  current: Point;
  phase: OverviewPhase;
  diveTo?: Point;
  /** The dive's screen is in: its shot can go. */
  ready?: boolean;
  matTile: string | null;
  /** A point's live cell. */
  getCell: (p: Point) => HTMLElement | undefined;
  /** Ask to drop back (Workspace changes the URL; this layer then plays 'closing'). */
  onClose: () => void;
  /** A screen was picked: Workspace mounts it live, this layer dives into it. */
  onDive: (p: Point) => void;
  onClosed: () => void;
  /** The camera is down on the picked screen. */
  onDived: () => void;
  /** Landed ('landed', Workspace stands on the screen now) and faded off. */
  onGone: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const matRef = useRef<HTMLDivElement>(null);
  const fineRef = useRef<HTMLDivElement>(null);
  const coarseRef = useRef<HTMLDivElement>(null);
  const anims = useRef<Animation[]>([]);
  const cellAnims = useRef<Animation[]>([]);
  const [hover, setHover] = useState<Point | null>(null);
  /** The camera is all the way up: names and frames are written in. */
  const [up, setUp] = useState(false);

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const play = (from: Rect, to: Rect, cells: Point[], onEnd?: () => void, toMat: Point = current) => {
    const path = cameraPath(from, to);
    const opts: KeyframeAnimationOptions = { duration: reduced() ? 0 : DURATION, easing: EASING, fill: 'forwards' };
    const mat = matRef.current!;
    const [w, h] = [mat.offsetWidth, mat.offsetHeight];
    const [o0, o1] = [matOrigin(current), matOrigin(toMat)];
    const mats = path.map((c, i) => {
      const u = i / (path.length - 1);
      return matAt(c, { x: o0.x + (o1.x - o0.x) * u, y: o0.y + (o1.y - o0.y) * u }, w, h);
    });
    anims.current.forEach((a) => a.cancel());
    cellAnims.current.forEach((a) => a.cancel());
    anims.current = [
      ref.current!.animate(path.map((c) => ({ transform: layerTf(c) })), opts),
      fineRef.current!.animate(mats.map((m) => m.fine), opts),
      coarseRef.current!.animate(mats.map((m) => m.coarse), opts),
    ];
    cellAnims.current = cells.flatMap((p) => {
      const el = getCell(p);
      if (!el) return [];
      const shift: [number, number] = [current.pos[0] - p.pos[0], p.pos[1] - current.pos[1]];
      el.style.transformOrigin = '0 0';
      return [el.animate(path.map((c) => ({ transform: cellTf(slotOf(p), c, shift) })), opts)];
    });
    anims.current[0].finished.then(() => onEnd?.(), () => {});
  };

  /** This layer and its mat fade in (lifting off) or out (landed). */
  const fade = (to: 0 | 1, onEnd?: () => void) => {
    const opts: KeyframeAnimationOptions = { duration: reduced() ? 0 : 180, fill: 'forwards' };
    const a = matRef.current!.animate([{ opacity: 1 - to }, { opacity: to }], opts);
    ref.current!.animate([{ opacity: 1 - to }, { opacity: to }], opts);
    a.finished.then(() => onEnd?.(), () => {});
  };

  // Lift off on mount; drop back or dive when asked. Layout effect: the first frame is already
  // the camera on the screen, so nothing jumps.
  useLayoutEffect(() => {
    if (phase === 'open') {
      fade(1);
      play(slotOf(current), FULL, [current], () => {
        // Up: the layer stands still now, so let it be drawn at its own size again.
        anims.current.forEach((a) => {
          a.commitStyles();
          a.cancel();
        });
        setUp(true);
      });
    } else setUp(false);
    if (phase === 'closing') play(FULL, slotOf(current), [current], () => fade(0, onClosed));
    else if (phase === 'diving' && diveTo) play(FULL, slotOf(diveTo), [current, diveTo], onDived, diveTo);
    else if (phase === 'landed') {
      // Workspace stands on the screen in this same render: the live cell back to its place
      // before paint, then the copy fades off the real table.
      cellAnims.current.forEach((a) => a.cancel());
      fade(0, onGone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Gone: the live cells go back to their places in the same frame (layout cleanup, before paint).
  useLayoutEffect(() => () => cellAnims.current.forEach((a) => a.cancel()), []);

  useEffect(() => {
    if (phase !== 'open') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  return (
    <>
      {/* The mat, the same tile as the real one, sized and shifted with the camera; far off,
          only its coarse grid. */}
      <div ref={matRef} className="ov-mat" aria-hidden>
        <div ref={fineRef} className="ov-mat-grid" style={{ backgroundImage: matTile ? `url(${matTile})` : undefined }} />
        <div ref={coarseRef} className="ov-mat-grid is-coarse" style={{ opacity: 0 }} />
      </div>
      <div
        ref={ref}
        className="ov-layer"
        data-up={up ? '' : undefined}
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {/* The table, scaled down: a shot of every other screen in its cell. Each is a layer of
            its own holding the whole image, so it stays sharp as the camera dives into it. (Not
            one big scaled-down table: Chrome leaves out what lies far off such a layer.) */}
        <div className="ov-table" aria-hidden>
          {POINTS.map(
            (p) =>
              p !== current && (
                <img
                  key={p.path}
                  className="ov-shot"
                  src={miniatureOf(p)}
                  alt=""
                  draggable={false}
                  decoding="async"
                  style={{ left: pct(slotOf(p).x), top: pct(slotOf(p).y), width: pct(M), height: pct(M) }}
                  data-hover={p === hover ? '' : undefined}
                  data-gone={p === diveTo && ready ? '' : undefined}
                />
              ),
          )}
        </div>

        {ZONES.map(({ zone, name, below, style }) => (
          <div key={zone} className={`ov-zone ${below ? 'is-below' : ''}`} style={style} aria-hidden>
            <span className="ov-zone-name">{name}</span>
          </div>
        ))}

        {POINTS.map((p) => {
          const slot = slotOf(p);
          const isHere = p === current;
          return (
            <button
              key={p.path}
              type="button"
              className={`ov-slot ${isHere ? 'is-here' : ''}`}
              style={{ left: pct(slot.x), top: pct(slot.y), width: pct(slot.c), height: pct(slot.c) }}
              onClick={() => (isHere ? onClose() : onDive(p))}
              onPointerEnter={() => setHover(p)}
              onPointerLeave={() => setHover((h) => (h === p ? null : h))}
              aria-label={isHere ? `${p.label} (you are here)` : p.label}
              aria-current={isHere ? 'location' : undefined}
            >
              <span className="ov-name">{isHere ? `you are here · ${p.short ?? p.label}` : p.short ?? p.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
