import { Link } from 'react-router-dom';
import { POINTS, labelFor, type Point, type PointNav } from './points';
import { APP_PATH } from './partPoints';
import './mapHud.css';

/**
 * The table's map (README: Navigation), in white chalk-pencil, like the hero's sheet. Here:
 * the minimap, drawn straight on the mat in the top-right corner of every screen (each screen
 * has its own copy, so in a flight it slides with the table). A plan of the table cropped
 * round where you are (zones in dashed frames, the point you're on filled in and looped),
 * in a sketched frame whose bottom-left corner is drawn dog-eared, the hint that it opens:
 * clicking the plan goes to the map's own screen (mapScreen.tsx), drawn with `Plan` and
 * `MapSheet` from here. Under it, drawn on the mat too, one arrow-shaped button per way to go.
 * The pencil grain comes from the shared chalk filter (ChalkFilter, rendered once by
 * Workspace).
 */

const xs = POINTS.map((p) => p.pos[0]);
const ys = POINTS.map((p) => p.pos[1]);
const MIN_X = Math.min(...xs);
const MAX_Y = Math.max(...ys);
const COLS = Math.max(...xs) - MIN_X + 1;
const ROWS = MAX_Y - Math.min(...ys) + 1;

/** Minimap: one tile per cell, CELL_W x CELL_H px. */
const CELL_W = 22;
const CELL_H = 15;
// The minimap shows at most VIEW_COLS columns (cropped round where you are), so the map
// stays VIEW_COLS * CELL_W + 24 = 156 px wide however wide the table grows. Points that put
// UI in the top-right corner keep clear of it (ExplorePoint: right-[188px]).
const VIEW_COLS = Math.min(COLS, 6);
const VIEW_W = VIEW_COLS * CELL_W;
const FULL_W = COLS * CELL_W;
/** Room above and below the minimap's plan, so the loop round a first- or last-row point shows. */
const LOOP_ROOM = 5;

/** The search param that turns a screen's URL into its map's (e.g. /ram?map). */
export const MAP_PARAM = 'map';

/** How far the minimap's plan slides left so the current column sits mid-window. */
function cropOffset(point: Point) {
  const center = (point.pos[0] - MIN_X + 0.5) * CELL_W;
  return Math.min(Math.max(center - VIEW_W / 2, 0), FULL_W - VIEW_W);
}

/** A rectangle of cells, in % of the plan. */
function cellBox(x0: number, x1: number, y0: number, y1: number) {
  return {
    left: `${((x0 - MIN_X) / COLS) * 100}%`,
    top: `${((MAX_Y - y1) / ROWS) * 100}%`,
    width: `${((x1 - x0 + 1) / COLS) * 100}%`,
    height: `${((y1 - y0 + 1) / ROWS) * 100}%`,
  };
}

type Zone = Point['zone'];

/**
 * Where each zone's name is written on the map's screen: a free cell next to its frame
 * (README: Structure), and which edge of that cell the name hugs.
 */
const ZONE_NAMES: Record<Zone, { name: string; cell: [number, number]; at: 'top' | 'middle' | 'bottom' }> = {
  landing: { name: 'landing', cell: [1, 0], at: 'middle' },
  journey: { name: 'main journey', cell: [0, -4], at: 'top' },
  components: { name: 'components', cell: [-8, -2], at: 'bottom' },
  peripherals: { name: 'peripherals', cell: [1, -2], at: 'bottom' },
};

/** The dashed frame round each zone: the bounds of its points. */
const ZONES = (Object.keys(ZONE_NAMES) as Zone[]).map((zone) => {
  const ps = POINTS.filter((p) => p.zone === zone);
  const zx = ps.map((p) => p.pos[0]);
  const zy = ps.map((p) => p.pos[1]);
  return { zone, box: cellBox(Math.min(...zx), Math.max(...zx), Math.min(...zy), Math.max(...zy)) };
});

/** The main journey's stops, in order (README: Main journey): numbered on the map's screen. */
const JOURNEY_STOPS = ['/ssd', '/ram', '/cpu-decode', '/cpu-text-as-number', '/gpu', '/monitor'];

export default function MapHud({
  current,
  path,
  nav,
}: {
  /** The point this copy lies on. */
  current: Point;
  /** Its URL (sub-URLs matter: journey steps). */
  path: string;
  nav: PointNav;
}) {
  return (
    <nav
      aria-label="Map of the table"
      className="map-hud pointer-events-none absolute right-4 top-4 z-30 flex flex-col items-end"
    >
      <div className="map-chalk pointer-events-auto">
        <Sketch points={FRAME} seed={3} />
        <div
          className="relative overflow-hidden"
          style={{ width: VIEW_W, height: ROWS * CELL_H + 2 * LOOP_ROOM }}
        >
          <div
            className="absolute left-0"
            style={{
              top: LOOP_ROOM,
              bottom: LOOP_ROOM,
              width: FULL_W,
              transform: `translateX(${-cropOffset(current)}px)`,
            }}
          >
            <Plan current={current} />
          </div>
          {/* The whole plan opens the map's own screen, next to this one. */}
          <Link to={`${path}?${MAP_PARAM}`} className="map-open absolute inset-0" aria-label="Open the map" />
        </div>

        <div className="map-notes mt-2 flex flex-col" style={{ width: VIEW_W }}>
          <p className="map-where">{labelFor(path)}</p>
          <p className="map-zone-line">{ZONE_NAMES[current.zone].name}</p>
        </div>
      </div>

      {/* The main way around: arrows drawn on the mat, the target written inside, since
          ↑ ↓ on the keyboard (and the wheel) do the same. */}
      <div className="map-keys pointer-events-auto">
        <NavArrow dir="up" to={nav.up} label={nav.up && `Scroll up: ${labelFor(nav.up)}`} />
        <NavArrow dir="down" to={nav.down} label={nav.down && `Scroll down: ${labelFor(nav.down)}`} />
        {/* The way back to the computer, unless scrolling up already is. */}
        {nav.home && nav.up !== APP_PATH && <NavArrow dir="left" to={APP_PATH} label="To the computer" />}
      </div>
    </nav>
  );
}

/**
 * The map's screen sheet: the whole table, named, with every point a link that flies there.
 * `currentPath` is the URL you came from, so "you are here" takes you back to it exactly
 * (e.g. the same journey step).
 */
export function MapSheet({ current, currentPath }: { current: Point; currentPath: string }) {
  return <Plan current={current} big links={currentPath} />;
}

/**
 * The plan of the table: zones in dashed frames, one tile per point, the pencil's loop
 * round `current`. `big` adds the zones' names, the points' names and the journey's stops.
 * With `links` (the URL of `current`) the tiles are links that fly there.
 */
function Plan({ current, big, links }: { current: Point; big?: boolean; links?: string }) {
  return (
    <div className={`map-ink absolute inset-0 ${big ? 'is-big' : ''}`}>
      {ZONES.map(({ zone, box }) => (
        <div key={zone} className="absolute" style={box} aria-hidden>
          <div className={`map-zone ${zone === current.zone ? 'is-here' : ''}`} />
        </div>
      ))}

      {big &&
        (Object.keys(ZONE_NAMES) as Zone[]).map((zone) => {
          const { name, cell, at } = ZONE_NAMES[zone];
          return (
            <div
              key={zone}
              aria-hidden
              className={`map-zone-name absolute flex ${
                at === 'top' ? 'items-start' : at === 'bottom' ? 'items-end' : 'items-center'
              }`}
              style={cellBox(cell[0], cell[0], cell[1], cell[1])}
            >
              <span>{name}</span>
            </div>
          );
        })}

      {POINTS.map((p) => {
        const here = p === current;
        const stop = big ? JOURNEY_STOPS.indexOf(p.path) + 1 : 0;
        const inside = (
          <>
            {big && <span className="map-tile-name">{p.short ?? p.label}</span>}
            {stop > 0 && (
              <span className="map-stop" aria-hidden>
                {stop}
              </span>
            )}
          </>
        );
        const className = `map-tile ${here ? 'is-here' : ''}`;
        return (
          <div key={p.path} className="map-cell absolute" style={cellBox(p.pos[0], p.pos[0], p.pos[1], p.pos[1])}>
            {links ? (
              <Link
                to={here ? links : p.path}
                aria-label={p.label}
                aria-current={here ? 'location' : undefined}
                className={className}
              >
                {inside}
              </Link>
            ) : (
              <span className={className}>{inside}</span>
            )}
          </div>
        );
      })}

      {/* The pencil's loop round where you are; drawn in when this copy appears. */}
      <svg
        className="map-loop"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
        style={cellBox(current.pos[0], current.pos[0], current.pos[1], current.pos[1])}
      >
        <path d={LOOP} pathLength={1} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

type Pt = [number, number];

/** Shapes in a 100×100 box (stretched to their element), clockwise. */
const EAR = 10;
const FRAME: Pt[] = [[0, 0], [100, 0], [100, 100], [EAR, 100], [0, 100 - EAR]];
const ARROWS: Record<'up' | 'down' | 'left', Pt[]> = {
  up: [[0, 32], [50, 0], [100, 32], [100, 100], [0, 100]],
  down: [[0, 0], [100, 0], [100, 68], [50, 100], [0, 68]],
  left: [[0, 50], [14, 0], [100, 0], [100, 100], [14, 100]],
};

const SEEDS = { up: 11, down: 23, left: 37 };

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A hand-drawn loop round (50, 50) in a 100×100 box: wanders a little, overshoots its start. */
function penLoop() {
  const rnd = mulberry32(42);
  const start = -2.6,
    sweep = Math.PI * 2 + 0.55;
  const n = 26;
  const ph = rnd() * 6;
  const p: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = start + sweep * t;
    // drifts outward as it goes round, so the overshoot doesn't land on the start
    const k = 1 + 0.035 * Math.sin(a * 2 + ph) + 0.07 * t + (rnd() - 0.5) * 0.012;
    p.push([50 + Math.cos(a) * 46 * k, 50 + Math.sin(a) * 46 * k]);
  }
  // Catmull-Rom through the points, as cubic Béziers
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)],
      p1 = p[i],
      p2 = p[i + 1],
      p3 = p[Math.min(p.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
/** The pencil loop round where you are (drawn on the plan). */
const LOOP = penLoop();

/**
 * A shape drawn by hand: each side a separate stroke that overshoots its corners a little and
 * isn't quite where the last one ended, the way you sketch a box with a pencil.
 */
function sketch(points: Pt[], seed: number) {
  const rnd = mulberry32(seed);
  const j = () => (rnd() - 0.5) * 1.6;
  return points
    .map((a, i) => {
      const b = points[(i + 1) % points.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const o0 = 1 + rnd() * 2.5, o1 = 1 + rnd() * 2.5;
      const x0 = a[0] - (dx / len) * o0 + j(), y0 = a[1] - (dy / len) * o0 + j();
      const x1 = b[0] + (dx / len) * o1 + j(), y1 = b[1] + (dy / len) * o1 + j();
      return `M${x0.toFixed(1)},${y0.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)}`;
    })
    .join(' ');
}

/** Same points as a CSS polygon, to clip a fill to the drawn shape. */
const polygon = (points: Pt[]) => `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;

function Sketch({ points, seed }: { points: Pt[]; seed: number }) {
  return (
    <svg className="map-sketch" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <path d={sketch(points, seed)} vectorEffect="non-scaling-stroke" />
      {points === FRAME && (
        // The fold of the dog-eared corner.
        <path d={`M${EAR},100 L${EAR - 0.5},${100 - EAR + 0.5} L0,${100 - EAR}`} vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}

/**
 * One way to go: an arrow drawn in chalk on the mat, pointing where the camera flies, with
 * the target written inside. Hover hatches it in; press and the chalk bears down.
 */
function NavArrow({ dir, to, label }: { dir: 'up' | 'down' | 'left'; to?: string; label?: string }) {
  if (!to) return null;
  const points = ARROWS[dir];
  return (
    <Link
      to={to}
      className={`map-arrow is-${dir}`}
      aria-label={label}
      style={{ ['--shape' as string]: polygon(points) }}
    >
      <span className="map-arrow-hatch" aria-hidden />
      <Sketch points={points} seed={SEEDS[dir]} />
      <span className="map-arrow-label" aria-hidden>
        {labelFor(to)}
      </span>
    </Link>
  );
}
