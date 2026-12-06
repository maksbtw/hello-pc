import { useMemo, type ReactNode } from 'react';
import { POINTS } from './points';
import { cellStyle } from './geometry';

/**
 * PROTOTYPE — the "working surface" idea.
 *
 * Instead of one giant photo of a cutting mat, the table is a cheap tiling CSS grid
 * (see workspace.css) plus this layer of scattered "mess": pencil shavings, a coffee
 * ring, scalpel cuts, graphite dust, a scrap of paper. Each cell's mess is generated
 * from a seed derived from its grid coordinates, so every working point looks unique
 * but stays identical across reloads and visitors — nothing is stored or downloaded.
 *
 * Quality is deliberately rough: this is here to show the concept on the real page.
 * Later the decals become real PNG/WebP sprites and the colors become design tokens.
 */

// --- Deterministic RNG: mulberry32 seeded from the cell's (x, y). ---
function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngForCell(x: number, y: number) {
  const seed = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ 0x9e3779b9) >>> 0;
  return mulberry32(seed);
}

type DecalKind =
  | 'shaving'
  | 'coffee'
  | 'cut'
  | 'dust'
  | 'paper'
  | 'smudge'
  | 'eraser'
  // Heavier surface wear — the non-repeating layer that hides the tile's repetition.
  | 'scratchDeep'
  | 'scuff'
  | 'stain'
  | 'mottle';

type Decal = {
  kind: DecalKind;
  leftPct: number;
  topPct: number;
  rot: number;
  scale: number;
  opacity: number;
};

// Objects physically lying on the mat → they cast the baked shadow. Everything else is
// wear *in* the surface → flat, no shadow.
const OBJECT_KINDS = new Set<DecalKind>(['shaving', 'paper', 'eraser']);
const isSurface = (k: DecalKind) => !OBJECT_KINDS.has(k);

// Scatter weighting: light cuts/dust common on a used mat; heavy wear and paper rare.
const KINDS: DecalKind[] = [
  'cut',
  'cut',
  'cut',
  'dust',
  'dust',
  'smudge',
  'scratchDeep',
  'scuff',
  'stain',
  'shaving',
  'eraser',
  'coffee',
  'paper',
];

function decalsForCell(x: number, y: number): Decal[] {
  const rnd = rngForCell(x, y);
  const out: Decal[] = [];

  // Point 2, part A: 1–2 big soft tone patches so each cell's surface is unevenly lit/worn.
  // This is the main thing that breaks up the repeating grid tile.
  const mottles = 1 + Math.floor(rnd() * 2);
  for (let i = 0; i < mottles; i++) {
    out.push({
      kind: 'mottle',
      leftPct: 15 + rnd() * 70,
      topPct: 15 + rnd() * 70,
      rot: rnd() * 360,
      scale: 2.4 + rnd() * 2.6,
      opacity: 0.18 + rnd() * 0.25,
    });
  }

  // Point 2, part B: scattered mess + wear.
  const count = 2 + Math.floor(rnd() * 4); // 2..5
  for (let i = 0; i < count; i++) {
    const kind = KINDS[Math.floor(rnd() * KINDS.length)];
    out.push({
      kind,
      leftPct: 6 + rnd() * 88,
      topPct: 6 + rnd() * 88,
      rot: rnd() * 360,
      scale: 0.7 + rnd() * 1.1,
      opacity: 0.5 + rnd() * 0.5,
    });
  }
  return out;
}

// --- The little SVGs. One per kind; wrapper handles position/rotation/scale. ---
function DecalShape({ kind }: { kind: DecalKind }) {
  switch (kind) {
    case 'shaving':
      return (
        <svg viewBox="0 0 60 40" width={64} height={43}>
          <path d="M5 20 C12 3 48 3 55 20 C48 32 12 32 5 20 Z" fill="#c9924f" />
          <path d="M5 20 C13 11 47 11 55 20" fill="none" stroke="#6f4620" strokeWidth="1.2" />
          <path d="M5 20 C12 3 48 3 55 20" fill="none" stroke="#e3b87d" strokeWidth="1" />
          <circle cx="55" cy="20" r="2.2" fill="#2d2d33" />
        </svg>
      );
    case 'coffee':
      return (
        <svg viewBox="0 0 90 90" width={96} height={96}>
          <circle cx="45" cy="45" r="36" fill="none" stroke="rgba(74,45,20,0.38)" strokeWidth="3" />
          <circle cx="45" cy="45" r="31" fill="none" stroke="rgba(74,45,20,0.12)" strokeWidth="7" />
        </svg>
      );
    case 'cut':
      return (
        <svg viewBox="0 0 120 8" width={120} height={8}>
          <line x1="2" y1="4" x2="118" y2="3" stroke="rgba(235,245,240,0.28)" strokeWidth="1" />
          <line x1="2" y1="5" x2="118" y2="5" stroke="rgba(0,0,0,0.22)" strokeWidth="1" />
        </svg>
      );
    case 'dust': {
      // Scatter of graphite flecks (fixed layout — the wrapper rotates the whole cluster).
      const flecks = [
        [8, 10, 1.4],
        [22, 6, 1],
        [16, 20, 1.8],
        [30, 16, 1.1],
        [12, 28, 1],
        [26, 30, 1.5],
        [38, 24, 0.9],
      ];
      return (
        <svg viewBox="0 0 48 40" width={48} height={40}>
          {flecks.map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill="rgba(35,35,40,0.5)" />
          ))}
        </svg>
      );
    }
    case 'paper':
      return (
        <svg viewBox="0 0 80 58" width={80} height={58}>
          <rect x="2" y="2" width="76" height="54" rx="1" fill="#efe9db" stroke="rgba(0,0,0,0.18)" />
          <line x1="10" y1="16" x2="60" y2="16" stroke="rgba(60,60,70,0.4)" strokeWidth="1.5" />
          <line x1="10" y1="26" x2="54" y2="26" stroke="rgba(60,60,70,0.3)" strokeWidth="1.5" />
          <line x1="10" y1="36" x2="66" y2="36" stroke="rgba(60,60,70,0.25)" strokeWidth="1.5" />
        </svg>
      );
    case 'smudge':
      return (
        <svg viewBox="0 0 100 50" width={100} height={50}>
          <ellipse cx="50" cy="25" rx="46" ry="18" fill="rgba(30,30,36,0.09)" />
          <ellipse cx="42" cy="22" rx="30" ry="11" fill="rgba(30,30,36,0.07)" />
        </svg>
      );
    case 'eraser': {
      const bits = [
        [6, 12, 10, 4],
        [20, 8, 12, 5],
        [14, 22, 9, 4],
        [30, 18, 11, 4],
      ];
      return (
        <svg viewBox="0 0 48 34" width={48} height={34}>
          {bits.map(([x, y, w, h], i) => (
            <rect
              key={i}
              x={x}
              y={y}
              width={w}
              height={h}
              rx={h / 2}
              fill="rgba(225,220,205,0.75)"
              transform={`rotate(${i * 37} ${x + w / 2} ${y + h / 2})`}
            />
          ))}
        </svg>
      );
    }
    case 'scratchDeep':
      // A longer blade cut into the mat: dark groove + a thin lighter lip.
      return (
        <svg viewBox="0 0 170 12" width={170} height={12}>
          <path d="M3 7 C40 5 90 8 167 6" fill="none" stroke="rgba(0,0,0,0.2)" strokeWidth="1.2" />
          <path d="M3 6 C40 4 90 7 167 5" fill="none" stroke="rgba(230,245,238,0.16)" strokeWidth="0.7" />
        </svg>
      );
    case 'scuff':
      // Abraded patch where the printed grid has rubbed away — soft, desaturated.
      return (
        <svg viewBox="0 0 120 70" width={120} height={70}>
          <ellipse cx="60" cy="35" rx="52" ry="26" fill="rgba(210,225,218,0.08)" />
          <ellipse cx="50" cy="31" rx="34" ry="16" fill="rgba(210,225,218,0.07)" />
          <ellipse cx="72" cy="40" rx="22" ry="11" fill="rgba(40,55,48,0.06)" />
        </svg>
      );
    case 'stain':
      // Irregular darker blotch (glue, ink, dried liquid).
      return (
        <svg viewBox="0 0 110 90" width={110} height={90}>
          <path
            d="M20 46 C14 26 40 14 60 20 C84 10 100 30 96 50 C104 70 80 86 58 80 C34 88 24 66 20 46 Z"
            fill="rgba(22,34,28,0.08)"
          />
          <path
            d="M34 46 C32 34 48 28 60 32 C76 28 84 40 80 50 C86 62 70 72 56 68 C42 70 36 58 34 46 Z"
            fill="rgba(22,34,28,0.06)"
          />
        </svg>
      );
    case 'mottle':
      // Big soft tone variation — the main repetition-breaker. Light or dark is chosen by
      // flipping the fill via a per-instance value isn't needed; low-alpha light reads as
      // a worn sheen on the dark mat.
      return (
        <svg viewBox="0 0 320 220" width={320} height={220}>
          <ellipse cx="160" cy="110" rx="150" ry="100" fill="rgba(235,245,240,0.05)" />
          <ellipse cx="135" cy="95" rx="95" ry="62" fill="rgba(5,12,9,0.05)" />
        </svg>
      );
    default:
      return null;
  }
}

// Cells where a sheet or a slate lies over most of the mat: objects there would poke out from under it.
const COVERED = new Set(
  POINTS.filter((p) => p.path === '/start' || p.path === '/about').map((p) => p.pos.join(',')),
);

function CellMess({ x, y }: { x: number; y: number }) {
  const decals = useMemo(() => {
    const all = decalsForCell(x, y);
    return COVERED.has(`${x},${y}`) ? all.filter((d) => isSurface(d.kind)) : all;
  }, [x, y]);
  return (
    <div className="ws-mess" style={cellStyle([x, y])} aria-hidden>
      {decals.map((d, i) => (
        // Outer span stays world-aligned and carries the baked drop-shadow, so every
        // decal's shadow falls the same way (one global light) no matter how the decal
        // itself is rotated. The inner span does the rotation/scale.
        <span
          key={i}
          className={isSurface(d.kind) ? 'ws-decal is-flat' : 'ws-decal'}
          style={{ left: `${d.leftPct}%`, top: `${d.topPct}%`, opacity: d.opacity }}
        >
          <span
            className="ws-decal-inner"
            style={{ transform: `rotate(${d.rot}deg) scale(${d.scale})` }}
          >
            <DecalShape kind={d.kind} />
          </span>
        </span>
      ))}
    </div>
  );
}

/** Decal layer: fills every cell in the bounding box of the points (plus a margin). */
/** The mat covers every cell around the points (one cell of margin), like the decals. */
export const MAT_AREA = (() => {
  const xs = POINTS.map((p) => p.pos[0]);
  const ys = POINTS.map((p) => p.pos[1]);
  const minX = Math.min(...xs) - 1;
  const maxY = Math.max(...ys) + 1;
  return {
    ...cellStyle([minX, maxY]),
    width: `${(Math.max(...xs) + 1 - minX + 1) * 100}%`,
    height: `${(maxY - (Math.min(...ys) - 1) + 1) * 100}%`,
  };
})();

export default function MatDecals(): ReactNode {
  const cells = useMemo(() => {
    const xs = POINTS.map((p) => p.pos[0]);
    const ys = POINTS.map((p) => p.pos[1]);
    const minX = Math.min(...xs) - 1;
    const maxX = Math.max(...xs) + 1;
    const minY = Math.min(...ys) - 1;
    const maxY = Math.max(...ys) + 1;
    const list: { x: number; y: number }[] = [];
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) list.push({ x, y });
    return list;
  }, []);

  return (
    <div className="ws-mess-layer" aria-hidden>
      {cells.map(({ x, y }) => (
        <CellMess key={`${x},${y}`} x={x} y={y} />
      ))}
    </div>
  );
}
