import { useId } from 'react';
import drawing from './pc-drawing.json';

/**
 * The slate's three chalk drawings (Tour.tsx). Explore is the hero's PC (pc-drawing.json),
 * only its main strokes, with the graphics card and the power supply pulled out the way they
 * slide in on the hero. Journeys and Concepts are drawn by hand here.
 */

type Part = { strokes: { d: string; w: number }[]; own: string[]; ownAt: number[]; off?: number[] };
const d = drawing as unknown as { parts: Part[]; installs: { outline: string }[] };

const BIG = 'M-9999,-9999H9999V9999H-9999Z';
const SCENE = 5; // the case with everything but the two pulled-out parts
const REST = [0, 1, 2, 3, 4, 5];
const GPU = 6,
  PSU = 7;
const OUTLINE: Record<number, string> = {
  [GPU]: d.installs[3].outline,
  [PSU]: d.installs[4].outline,
};
const PULL = 1.15; // how far out, in slides
const [ox, oy] = d.parts[1].off!.map((v) => v * PULL);
const OUT = `translate(${ox.toFixed(1)} ${oy.toFixed(1)})`;
type Seg = { a: number[]; b: number[]; u: number[]; len: number };
function seg(path: string): Seg {
  const v = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const a = [v[0], v[1]],
    b = [v[v.length - 2], v[v.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { a, b, u: [(b[0] - a[0]) / len, (b[1] - a[1]) / len], len };
}
// a line too close to one already kept, and running alongside it, would fill in once chalked
function crowds(s: Seg, k: Seg) {
  if (Math.abs(s.u[0] * k.u[1] - s.u[1] * k.u[0]) > 0.14) return false;
  const m = [(s.a[0] + s.b[0]) / 2 - k.a[0], (s.a[1] + s.b[1]) / 2 - k.a[1]];
  const along = m[0] * k.u[0] + m[1] * k.u[1];
  const across = Math.abs(m[0] * k.u[1] - m[1] * k.u[0]);
  return across < GAP && along > -s.len / 2 && along < k.len + s.len / 2;
}
const GAP = 26; // viewBox units: about 8px at the drawing's size
// outlines only, and no two lines so close they'd merge: chalk at this size can't hold them
const lines = (i: number) => {
  const kept: Seg[] = [];
  return d.parts[i].strokes
    .filter((s) => s.w > 1.2)
    .filter((s) => {
      const g = seg(s.d);
      if (g.len < 30 || kept.some((k) => crowds(g, k))) return false;
      kept.push(g);
      return true;
    })
    .map((s) => s.d)
    .join(' ');
};
const PATHS = Object.fromEntries([...REST, GPU, PSU].map((i) => [i, lines(i)]));

/** Explore: the PC, its graphics card and power supply pulled out on coral arrows. */
export function ExploreDrawing() {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="sl-pic" viewBox="20 40 945 860" aria-hidden>
      <defs>
        {REST.map((i) => (
          <clipPath key={i} id={`${id}-own${i}`}>
            <path clipRule="evenodd" d={BIG + (d.parts[i].own[d.parts[i].ownAt[SCENE]] ?? '')} />
          </clipPath>
        ))}
        {[GPU, PSU].map((i) => (
          <clipPath key={i} id={`${id}-out${i}`}>
            <path clipRule="evenodd" transform={OUT} d={BIG + OUTLINE[i]} />
          </clipPath>
        ))}
        <clipPath id={`${id}-front`}>
          <path clipRule="evenodd" d={BIG + OUTLINE[GPU]} />
        </clipPath>
      </defs>
      <g className="sl-ink">
        {/* what stays in the case, hidden where the pulled-out parts lie over it */}
        <g clipPath={`url(#${id}-out${GPU})`}>
          <g clipPath={`url(#${id}-out${PSU})`}>
            {REST.map((i) => (
              <path key={i} d={PATHS[i]} clipPath={`url(#${id}-own${i})`} />
            ))}
          </g>
        </g>
        {/* pulled out: the graphics card in front of the power supply */}
        <g transform={OUT}>
          <path d={PATHS[PSU]} clipPath={`url(#${id}-front)`} />
          <path d={PATHS[GPU]} />
        </g>
      </g>
      <g className="sl-coral">
        <path d="M560,505 C520,520 470,530 420,548 M436,532 L418,549 L442,556" />
        <path d="M498,680 C468,694 430,706 386,718 M402,702 L384,719 L408,727" />
      </g>
    </svg>
  );
}

/** a box drawn by hand: each side a little bowed, run past the corners */
function sketchRect(x: number, y: number, w: number, h: number, o = 3) {
  const s = (x1: number, y1: number, x2: number, y2: number, bow: number) =>
    `M${x1},${y1} Q${(x1 + x2) / 2 + bow},${(y1 + y2) / 2 - bow} ${x2},${y2}`;
  return [
    s(x - o, y + 0.5, x + w + o * 0.6, y - 0.6, 0.8),
    s(x + w, y - o, x + w + 0.7, y + h + o * 0.7, -0.6),
    s(x + w + o, y + h + 0.4, x - o * 0.8, y + h - 0.5, 0.7),
    s(x - 0.4, y + h + o, x + 0.5, y - o * 0.6, -0.8),
  ].join(' ');
}

// the letter A in pixels, 5 x 5, as it lands on the screen
const PIXEL_A = ['.###.', '#...#', '#####', '#...#', '#...#'];

/** Journeys: a key, a chip, a screen, and the coral path a letter takes through them. */
export function JourneysDrawing() {
  return (
    <svg className="sl-pic" viewBox="0 0 320 250" aria-hidden>
      <g className="sl-ink">
        {/* the key, seen a little from above */}
        <path d={sketchRect(22, 160, 64, 54)} />
        <path d="M22,214 L14,226 L94,227 L86,214 M14,226 L13,232 L95,233 L94,227" />
        <text x="44" y="198" className="sl-key">
          A
        </text>
        {/* the chip, with its pins */}
        <path d={sketchRect(132, 98, 58, 58)} />
        <path d={sketchRect(146, 112, 30, 30, 1.5)} />
        <path d="M140,98 v-9 M152,98 v-9 M164,98 v-9 M176,98 v-9 M140,156 v9 M152,156 v9 M164,156 v9 M176,156 v9 M132,108 h-9 M132,122 h-9 M132,136 h-9 M190,108 h9 M190,122 h9 M190,136 h9" />
        {/* the screen on its stand */}
        <path d={sketchRect(228, 22, 80, 58)} />
        <path d="M262,80 L258,98 M274,80 L278,98 M246,99 Q268,96 290,99" />
        {PIXEL_A.map((row, r) =>
          [...row].map((c, k) =>
            c === '#' ? (
              <rect key={`${r}${k}`} x={252 + k * 6.4} y={32 + r * 7.2} width="5" height="5.6" />
            ) : null,
          ),
        )}
      </g>
      <g className="sl-coral">
        <path d="M90,178 C110,176 112,150 126,138" strokeDasharray="5 6" />
        <path d="M118,132 L128,137 L120,146" />
        <path d="M198,104 C210,86 214,62 222,54" strokeDasharray="5 6" />
        <path d="M213,58 L223,52 L224,64" />
      </g>
    </svg>
  );
}

/** Concepts: a byte, half written and half wiped, because it isn't ready yet. */
export function ConceptsDrawing() {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="sl-pic" viewBox="0 0 320 250" aria-hidden>
      <defs>
        <filter id={`${id}-soft`}>
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <mask id={`${id}-wipe`}>
          <rect width="320" height="250" fill="#fff" />
          <g filter={`url(#${id}-soft)`} fill="#000">
            <path
              d="M178,40 C230,70 260,40 330,60 L330,150 C280,130 230,170 190,150 Z"
              opacity="0.9"
            />
            <path
              d="M120,170 C180,160 240,190 330,175 L330,230 C250,220 180,240 110,215 Z"
              opacity="0.7"
            />
          </g>
        </mask>
      </defs>
      <g mask={`url(#${id}-wipe)`}>
        <g className="sl-ink">
          <text x="18" y="96" className="sl-bits">
            0 1 0 0
          </text>
          <text x="170" y="96" className="sl-bits">
            0 0 0 1
          </text>
          <path d="M20,116 Q20,130 40,130 L140,130 Q156,130 160,146 Q164,130 180,130 L280,130 Q300,130 300,116" />
          <text x="112" y="184" className="sl-note">
            1 byte
          </text>
        </g>
        <g className="sl-coral">
          <text x="222" y="186" className="sl-note">
            = A
          </text>
        </g>
      </g>
    </svg>
  );
}
