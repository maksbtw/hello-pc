import { useEffect, useRef, useState } from 'react';
import { parts as partInfo, type PartName } from '../data/parts';
import { useSheetReady } from './sheetReady';

/**
 * The hand-drafted PC on the hero sheet, built in front of you. The strokes come from the
 * line-art lab (tools/lineart), traced from the same 3D models as Explore.
 *
 * Each part is drawn once, as fixed strokes; what hides one part behind another is a clip
 * per part, swapped as parts come and go. So a line is only ever covered or uncovered, never
 * redrawn (a redrawn line would come out with a different wobble).
 *
 * Once the sheet is half rolled: construction lines, then the empty case draws itself. Then the
 * parts, one at a time (the CPU, RAM and SSD together): each is drawn outside the open side
 * and slides in. While it moves,
 * it hides what's behind it, and the case frame and parts already in front of it hide it
 * (the lab works out, for points along the slide, where the scene is in front). Then the
 * dimensions go on.
 *
 * After that you can hover the motherboard (it comes out with the CPU, RAM and SSD on it),
 * the cooler, the graphics card or the power supply. The rest of the
 * drawing goes faint, like lines half rubbed out; the part slides a little way back out
 * along its path, its hidden edges dashed the way a draftsman marks them; and a note is
 * written beside it in the same hand as the sheet's Next, with a leader line to the part.
 *
 * Left alone, it shows the parts itself, one after another (auto). Hovering a part takes
 * over (manual); a while after the pointer leaves the parts, auto picks up again.
 *
 * It plays once per page load: coming back shows it built. Reduced motion shows it built
 * and still.
 */

type Drawing = typeof import('./pc-drawing.json');
type Stroke = { d: string; w: number; o: number };
type Part = {
  id: string;
  strokes: Stroke[];
  own: string[];
  ownAt: number[];
  off?: number[];
};
/** what slides in at once (the CPU, RAM and SSD go onto the board together) */
type Install = { parts: number[]; alone: number; outline: string; cover: string[] };
type Hover = {
  id: string;
  parts: number[];
  pull: number;
  outline: string;
  cover: string[];
  hit: number[][];
};
let loading: Promise<Drawing> | null = null;
const load = () => (loading ??= import('./pc-drawing.json').then((m) => m.default as Drawing));
let built = false; // the build has played (or started) on this page load

/** what each hover is called and what it does: the same copy as Explore */
const INFO: Record<string, PartName> = {
  motherboard: 'Motherboard',
  cooler: 'Cooler',
  gpu: 'GPU',
  psu: 'PSU',
};

/**
 * A box round everything, for clips that are everything except some holes: the drawing plus
 * room for a part slid all the way out. Keep it tight: Chrome rasters a clip over its whole
 * box, and a huge one made the parts drop out for a frame now and then while one slides.
 */
const BIG = 'M-300,-100H1340V1080H-300Z';
const pts = (p: number[][]) => p.map(([x, y]) => `${x},${y}`).join(' ');
const area = (p: number[][]) =>
  Math.abs(
    p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0),
  ) / 2;
const partsOf = (d: Drawing) => d.parts as Part[];
const hoversOf = (d: Drawing) => d.hovers as Hover[];
const installsOf = (d: Drawing) => d.installs as Install[];

export default function PcDrawing({ className = '' }: { className?: string }) {
  const ready = useSheetReady();
  const [d, setD] = useState<Drawing | null>(null);
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let on = true;
    load().then((x) => on && setD(x));
    return () => {
      on = false;
    };
  }, []);

  useEffect(() => {
    if (!d || !ready || !ref.current) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = play(ref.current, d, { instant: built || still, still });
    built = true;
    return stop;
  }, [d, ready]);

  if (!d) return null;
  const [, , w, h] = d.viewBox;
  // small parts on top, so each can be reached
  const hits = hoversOf(d)
    .map((hv, n) => ({ n, hit: hv.hit }))
    .sort((a, b) => area(b.hit) - area(a.hit));
  const off = partsOf(d)[1].off!,
    pullB = hoversOf(d)[d.board].pull;
  const boardOut = [off[0] * pullB, off[1] * pullB].map((v) => v.toFixed(1));
  const strokes = (list: Stroke[]) =>
    list.map((s, k) => <path key={k} d={s.d} strokeWidth={s.w} opacity={s.o} />);

  return (
    <svg
      ref={ref}
      className={`pc-drawing ${className}`}
      viewBox={d.viewBox.join(' ')}
      style={{ aspectRatio: `${w} / ${h}` }}
      role="img"
      aria-label="A hand-drawn desktop computer being assembled: case, motherboard, CPU, RAM, SSD, cooler, graphics card and power supply"
    >
      <defs>
        {/*
          What's in front is done with clip paths (each an even-odd path: a big box with holes),
          not masks: masks are redrawn offscreen every frame, and the build stutters with them.
        */}
        {/* each part at rest, minus what the rest of the scene covers (moves with the part) */}
        {d.parts.map((_, i) => (
          <clipPath key={i} id={`pcd-own-${i}`}>
            <path data-own={i} clipRule="evenodd" d={BIG} />
          </clipPath>
        ))}
        {/* what's at rest, minus the moving part's silhouette, plus where it's in front of that */}
        <clipPath id="pcd-scene-clip">
          <path data-sil clipRule="evenodd" d={BIG} />
          <path data-cover clipRule="evenodd" />
        </clipPath>
        {/* the moving part, minus where the scene is in front of it */}
        <clipPath id="pcd-part-clip">
          <path data-cover-out clipRule="evenodd" d={BIG} />
        </clipPath>
        {/* only where the scene is in front: the hovered part's hidden edges */}
        <clipPath id="pcd-hidden-clip">
          <path data-cover clipRule="evenodd" />
        </clipPath>
        {/*
          The same three again, for a hovered part going back in while the next one comes out
          (two things move at once only then).
        */}
        <clipPath id="pcd-scene-clip-2">
          <path data-sil clipRule="evenodd" d={BIG} />
          <path data-cover clipRule="evenodd" />
        </clipPath>
        <clipPath id="pcd-part-clip-2">
          <path data-cover-out clipRule="evenodd" d={BIG} />
        </clipPath>
        <clipPath id="pcd-hidden-clip-2">
          <path data-cover clipRule="evenodd" />
        </clipPath>
        {/* one strip per line of the note, each uncovered left to right as it's written */}
        <clipPath id="pcd-note-clip" data-reveal />
      </defs>
      <g className="pcd-ink">
        {/*
          Hovering a part dims the rest as one layer: opacity on each part's group would
          composite each one separately, every frame of the slide.
        */}
        <g className="pcd-dim">
          {/*
            Construction lines and dimensions: they show through the parts anyway, so nothing
            hides them (clipping these long lines every frame made the slides stutter).
          */}
          <g className="pcd-rest">
            <g data-layer="construction" display="none">
              {strokes(d.construction)}
            </g>
            <g data-layer="dims" display="none">
              {strokes(d.dims)}
              {d.texts.map((t, i) => (
                <text
                  key={i}
                  className="pcd-text"
                  x={t.x}
                  y={t.y}
                  fontSize={t.s}
                  textAnchor="middle"
                  transform={`rotate(${t.r} ${t.x} ${t.y})`}
                >
                  {t.text}
                </text>
              ))}
            </g>
          </g>
          <g data-layer="parts">
            {d.parts.map((p, i) => (
              <g key={i} data-slot={i} clipPath="url(#pcd-scene-clip)" display="none">
                <g data-move={i}>
                  <g clipPath={`url(#pcd-own-${i})`}>{strokes(p.strokes)}</g>
                </g>
              </g>
            ))}
          </g>
        </g>
        {/* a part picked up (sliding in, or hovered) is lifted out here, above the dimmed rest */}
        <g data-up="1" />
        <g data-up="2" />
        <g className="pcd-hidden" data-ghosts="1" clipPath="url(#pcd-hidden-clip)" />
        <g className="pcd-hidden" data-ghosts="2" clipPath="url(#pcd-hidden-clip-2)" />
      </g>
      {/* the note written beside a hovered part */}
      <g className="pcd-note" display="none" aria-hidden>
        <path data-leader pathLength={1} />
        <circle data-dot r={0} />
        <g clipPath="url(#pcd-note-clip)">
          <text data-title />
          <text data-body />
        </g>
      </g>
      {hits.map(({ n, hit }) => (
        <polygon key={n} data-hit={n} className="pcd-hit" points={pts(hit)} />
      ))}
      {/* all of the board once out, over the cooler and GPU too: moving across it stays on it */}
      <g transform={`translate(${boardOut[0]} ${boardOut[1]})`}>
        <polygon data-hit={d.board} className="pcd-board-area" points={pts(d.boardArea)} />
      </g>
    </svg>
  );
}

// ---------- the build ----------

const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
const DRAW = 'cubic-bezier(.5,0,.3,1)';
/** the note, in px as laid out 1440 wide; it scales with the drawing, as the sheet's own words do (unit: drawing units per px there) */
const NOTE = { title: 27, body: 16, width: 200, gap: 26, unit: 1.657 };
/** writing the note, ms: the leader; the title [start, duration]; the lines [start, a full line, the least a line takes] */
const WRITE = { leader: 200, title: [40, 170], lines: [230, 320, 140] };
/** going in, the share of the slide (at the end) over which its dashed hidden edges fade out */
const SETTLE = 0.3;
/** ms: the hovered part sliding out, and back in under what's in front of it */
const SLIDE_OUT = 420,
  SLIDE_BACK = 460,
  RUB_OUT = 220;
/** ms: auto, how long each part stays out; and how long after the last hover auto picks up */
const HOLD = 4200,
  IDLE = 6000,
  FIRST = 1500; // once built, a while to read the title before the first part comes out

/** rough length of a stroke: start to end */
function reach(d: string) {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  return Math.hypot(n[n.length - 2] - n[0], n[n.length - 1] - n[1]);
}

/**
 * Something that slides: some parts (moving as one), the scene they carry for what covers
 * what among themselves (-1: one part, nothing), and its clips' data.
 */
type Mover = {
  ids: number[];
  alone: number;
  outline: string;
  cover: string[];
  /** its hidden edges, dashed, and how strongly they show `t` of the way out */
  ghost?: SVGGElement;
  fade?: (t: number) => number;
};

function play(svg: SVGSVGElement, d: Drawing, opt: { instant: boolean; still: boolean }) {
  let dead = false;
  const timers: number[] = [],
    anims: Animation[] = [],
    offs: (() => void)[] = [];
  const at = (ms: number, f: () => void) => timers.push(window.setTimeout(() => !dead && f(), ms));
  const all = <T extends Element>(sel: string, root: ParentNode = svg) => [
    ...root.querySelectorAll<T>(sel),
  ];
  const one = <T extends Element>(sel: string) => svg.querySelector<T>(sel)!;
  const show = (el: Element, on = true) =>
    on ? el.removeAttribute('display') : el.setAttribute('display', 'none');
  const layer = (n: string) => one<SVGGElement>(`[data-layer="${n}"]`);
  /** a rAF tween; returns a cancel */
  const tween = (ms: number, f: (u: number) => void, done?: () => void) => {
    const t0 = performance.now();
    let off = false;
    const step = (now: number) => {
      if (dead || off) return;
      const u = Math.min(1, (now - t0) / ms);
      f(u);
      if (u < 1) requestAnimationFrame(step);
      else done?.();
    };
    requestAnimationFrame(step);
    return () => (off = true);
  };
  /** pencil: each stroke drawn from its start, the set spread over `span` ms */
  const drawOn = (els: SVGGeometryElement[], span: number, each: number, delay = 0) =>
    els.forEach((el, k) => {
      el.setAttribute('pathLength', '1');
      el.style.strokeDasharray = '1 2';
      const wait = delay + (els.length > 1 ? (span * k) / (els.length - 1) : 0);
      anims.push(
        el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: each,
          delay: wait,
          easing: DRAW,
          fill: 'backwards',
        }),
      );
    });
  const fade = (el: Element, ms: number, to = 1, from = 0) =>
    anims.push(
      el.animate([{ opacity: from }, { opacity: to }], {
        duration: ms,
        easing: 'ease-out',
        fill: 'forwards',
      }),
    );

  const parts = partsOf(d);
  const OFF = parts[1].off!; // every part slides the same way, through the open side
  const slots = parts.map((_, i) => one<SVGGElement>(`[data-slot="${i}"]`));
  const moves = parts.map((_, i) => one<SVGGElement>(`[data-move="${i}"]`));
  const owns = parts.map((_, i) => one<SVGPathElement>(`[data-own="${i}"]`));
  const partsLayer = layer('parts');
  const ownIn = (i: number, s: number) =>
    parts[i].ownAt[s] >= 0 ? parts[i].own[parts[i].ownAt[s]] : '';

  // scenes: s < stages is the case and the first s parts; stages + n is the PC without hover
  // n; stages + hovers + n is hover n on its own
  const whole = d.stages - 1; // the finished PC
  let scene = -1;
  const held = new Set<number>(); // parts picked up: the scene leaves them be
  const setScene = (s: number) => {
    scene = s;
    parts.forEach((_, i) => {
      if (held.has(i)) return;
      const on = d.scenes[s].includes(i);
      show(slots[i], on);
      if (on) owns[i].setAttribute('d', BIG + ownIn(i, s));
    });
  };

  /**
   * What moves, and the clips that sort out what's in front of it. One thing moves at a time
   * on track 1; on hover, the part going back in moves on track 2 while the next comes out.
   */
  type Track = {
    sil: SVGPathElement;
    covers: SVGPathElement[];
    coverOut: SVGPathElement;
    up: SVGGElement;
    ghosts: SVGGElement;
    scene: string;
    part: string;
  };
  const track = (k: string, n: string): Track => ({
    sil: one<SVGPathElement>(`#pcd-scene-clip${k} [data-sil]`),
    covers: [
      one<SVGPathElement>(`#pcd-scene-clip${k} [data-cover]`),
      one<SVGPathElement>(`#pcd-hidden-clip${k} [data-cover]`),
    ],
    coverOut: one<SVGPathElement>(`#pcd-part-clip${k} [data-cover-out]`),
    up: one<SVGGElement>(`[data-up="${n}"]`),
    ghosts: one<SVGGElement>(`[data-ghosts="${n}"]`),
    scene: `url(#pcd-scene-clip${k})`,
    part: `url(#pcd-part-clip${k})`,
  });
  const T1 = track('', '1'),
    T2 = track('-2', '2');
  const place = (m: Mover, t: number, key: number, tr = T1) => {
    const at = `translate(${(OFF[0] * t).toFixed(2)} ${(OFF[1] * t).toFixed(2)})`;
    for (const i of m.ids) moves[i].setAttribute('transform', at);
    if (m.ghost) {
      m.ghost.setAttribute('transform', at);
      m.ghost.style.opacity = m.fade!(t).toFixed(3);
    }
    tr.sil.setAttribute('transform', at);
    tr.covers.forEach((c) => c.setAttribute('d', m.cover[key]));
    tr.coverOut.setAttribute('d', BIG + m.cover[key]);
  };
  /** a track's clips back to clipping nothing */
  const free = (tr: Track) => {
    tr.sil.setAttribute('d', BIG);
    tr.sil.removeAttribute('transform');
    tr.covers.forEach((c) => c.setAttribute('d', ''));
    tr.coverOut.setAttribute('d', BIG);
  };
  /**
   * The two tracks hide behind each other too: while track 2 moves, the rest and track 1's
   * part are clipped by its scene clip, and its part by track 1's.
   */
  const cross = (on: boolean, front = 1) => {
    // between the two parts, only the one in front clips the other
    for (const [el, clip, use] of [
      [partsLayer, T2.scene, true],
      [T1.up, T2.scene, front === 2],
      [T2.up, T1.scene, front === 1],
    ] as const)
      if (on && use) el.setAttribute('clip-path', clip);
      else el.removeAttribute('clip-path');
  };
  /** pick it up out of the scene onto a track (its own clip, not the scene's), or put it back */
  const lift = (m: Mover, on: boolean, tr = T1) => {
    for (const i of m.ids) {
      slots[i].setAttribute('clip-path', on ? tr.part : T1.scene);
      if (on) {
        held.add(i);
        tr.up.append(slots[i]);
        show(slots[i]);
        owns[i].setAttribute('d', BIG + (m.alone >= 0 ? ownIn(i, m.alone) : ''));
      } else {
        held.delete(i);
        moves[i].removeAttribute('transform');
        // back in its place among the rest
        partsLayer.insertBefore(
          slots[i],
          slots.find((x, j) => j > i && x.parentNode === partsLayer) ?? null,
        );
      }
    }
    if (m.ghost) {
      if (on) tr.ghosts.append(m.ghost);
      show(m.ghost, on);
    }
    if (tr === T2) cross(on);
    if (on) tr.sil.setAttribute('d', BIG + m.outline);
    else {
      free(tr);
      setScene(scene);
    }
  };
  /** a part's hidden edges: the same strokes (none of the build's pencil dashes), dashed */
  offs.push(() => [T1.ghosts, T2.ghosts].forEach((g) => g.replaceChildren()));
  const ghostOf = (ids: number[], solid = false) => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('display', 'none');
    if (solid) g.setAttribute('data-solid', '');
    for (const i of ids) {
      const copy = moves[i].firstElementChild!.cloneNode(true) as SVGGElement;
      all<SVGPathElement>('path', copy).forEach((p) => {
        p.removeAttribute('pathLength');
        p.removeAttribute('style');
      });
      g.append(copy);
    }
    T1.ghosts.append(g);
    return g;
  };
  // going in, the edges it slides behind show dashed, and fade as it settles home
  const installs: Mover[] = installsOf(d).map((m) => ({
    ids: m.parts,
    alone: m.alone,
    outline: m.outline,
    cover: m.cover,
    ghost: opt.instant ? undefined : ghostOf(m.parts),
    fade: (t) => clamp01(t / SETTLE) * clamp01((1 - t) / 0.12),
  }));

  // built: a group's strokes become one path per weight and opacity, because thousands of
  // separate ones (each its own opacity) made every frame of a slide repaint them all and stutter
  const merge = (g: Element) => {
    const sets = new Map<string, string[]>();
    for (const p of [...g.children]) {
      if (!(p instanceof SVGPathElement) || p.hasAttribute('data-merged') || p.getAttribute('display') === 'none') continue;
      const k = `${p.getAttribute('stroke-width')}|${p.getAttribute('opacity')}`;
      sets.set(k, [...(sets.get(k) ?? []), p.getAttribute('d')!]);
      p.setAttribute('display', 'none'); // hidden, not removed: React owns it
    }
    for (const [k, ds] of sets) {
      const [w, o] = k.split('|');
      const m = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      m.setAttribute('d', ds.join(' '));
      m.setAttribute('stroke-width', w);
      m.setAttribute('opacity', o);
      m.setAttribute('data-merged', '');
      g.append(m);
    }
  };

  /** hover: the rest goes faint, the part slides partway out, a note is written beside it */
  const hover = () => {
    [layer('construction'), layer('dims'), ...moves.map((m) => m.firstElementChild!)].forEach(merge);
    installs.forEach((m) => m.ghost?.remove()); // the build's dashed edges: done with
    svg.setAttribute('data-hover', '');
    const PK = d.keys.out;
    const H = d.hovers.length;
    const hovers = hoversOf(d).map((hv, n) => {
      const mover: Mover = {
        ids: hv.parts,
        alone: d.stages + H + n,
        outline: hv.outline,
        cover: hv.cover,
        // the motherboard sits behind the cooler and GPU: drawn through them, not dashed
        ghost: ghostOf(hv.parts, hv.id === 'motherboard'),
        // its hidden edges come in as it comes out, and go as it slides back under
        fade: (t) => clamp01(t / hv.pull),
      };
      return { hv, mover, info: partInfo[INFO[hv.id]] };
    });
    const B = d.board;
    const keyOf = (t: number, pull: number) => Math.round((Math.min(t, pull) / pull) * (PK - 1));

    // the note
    const note = one<SVGGElement>('.pcd-note');
    const title = one<SVGTextElement>('[data-title]'),
      body = one<SVGTextElement>('[data-body]');
    const leader = one<SVGPathElement>('[data-leader]'),
      dot = one<SVGCircleElement>('[data-dot]');
    const reveal = one<SVGClipPathElement>('[data-reveal]');
    const caseBox = slots[0].getBBox();
    /** the note's lines, each a strip to uncover: when it starts (ms) and how long it takes */
    let rows: { strip: SVGRectElement; w: number; at: number; ms: number }[] = [];
    let written = 0; // ms: when the last line is done
    const NS = 'http://www.w3.org/2000/svg';
    /** write the note for hover n, laid out at the current scale */
    const writeNote = (n: number) => {
      const { hv, info } = hovers[n];
      const s = NOTE.unit;
      const tSize = NOTE.title * s,
        bSize = NOTE.body * s,
        maxW = NOTE.width * s;
      title.textContent = info.title;
      title.setAttribute('font-size', tSize.toFixed(2));
      body.setAttribute('font-size', bSize.toFixed(2));
      // wrap the line by hand: svg text doesn't
      body.replaceChildren();
      let line = document.createElementNS(NS, 'tspan');
      line.setAttribute('x', '0');
      body.append(line);
      let lines = 1;
      for (const word of info.tagline.split(' ')) {
        const was = line.textContent ?? '';
        line.textContent = was ? `${was} ${word}` : word;
        if (was && line.getComputedTextLength() > maxW) {
          line.textContent = was;
          line = document.createElementNS(NS, 'tspan');
          line.setAttribute('x', '0');
          line.setAttribute('dy', (bSize * 1.3).toFixed(2));
          line.textContent = word;
          body.append(line);
          lines++;
        }
      }
      title.setAttribute('y', '0');
      body.setAttribute('y', (tSize * 0.95).toFixed(2));
      const lineWs = [...body.children].map((c) =>
        (c as SVGTextContentElement).getComputedTextLength(),
      );
      const titleW = title.getComputedTextLength();
      const noteW = Math.max(titleW, ...lineWs);
      // the title first, quickly; then the description, line by line, each at writing pace
      const pad = 12 * s;
      const strip = (y0: number, y1: number) => {
        const r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', (-pad).toFixed(1));
        r.setAttribute('y', y0.toFixed(1));
        r.setAttribute('height', (y1 - y0).toFixed(1));
        r.setAttribute('width', '0');
        return r;
      };
      rows = [
        {
          strip: strip(-tSize * 1.1, tSize * 0.3),
          w: titleW + pad * 2,
          at: WRITE.title[0],
          ms: WRITE.title[1],
        },
      ];
      let at = WRITE.lines[0];
      lineWs.forEach((w, k) => {
        const base = tSize * 0.95 + k * bSize * 1.3;
        const ms = Math.max(WRITE.lines[2], (WRITE.lines[1] * w) / maxW);
        rows.push({
          strip: strip(base - bSize * 1.02, base + bSize * 0.28),
          w: w + pad * 2,
          at,
          ms,
        });
        at += ms;
      });
      written = at;
      reveal.replaceChildren(...rows.map((r) => r.strip));
      // where the part ends up, and a point on it for the leader
      const pulled = hv.pull;
      const off = OFF;
      const hx = hv.hit.map((p) => p[0] + off[0] * pulled),
        hy = hv.hit.map((p) => p[1] + off[1] * pulled);
      const left = Math.min(...hx),
        top = Math.min(...hy),
        bottom = Math.max(...hy);
      const ax = hx.reduce((a, b) => a + b) / hx.length,
        ay = hy.reduce((a, b) => a + b) / hy.length;
      // to the left of the case and of the part, level with the part
      const right = Math.min(caseBox.x, left) - NOTE.gap * s;
      const blockH = tSize + bSize * 1.3 * lines;
      const y0 = Math.max(top, Math.min(bottom, ay) - blockH * 0.4);
      const nx = right - noteW,
        ny = y0 + tSize * 0.75;
      note.setAttribute('transform', `translate(${nx.toFixed(1)} ${ny.toFixed(1)})`);
      // the leader: from the end of the title, bowing a little, to a dot on the part
      const sx = title.getComputedTextLength() + 14 * s,
        sy = -tSize * 0.32;
      const ex = ax - nx,
        ey = ay - ny;
      const mx = (sx + ex) / 2,
        my = (sy + ey) / 2 - Math.abs(ex - sx) * 0.12;
      leader.setAttribute(
        'd',
        `M${sx.toFixed(1)},${sy.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`,
      );
      leader.setAttribute('stroke-width', (1.6 * s).toFixed(2));
      dot.setAttribute('cx', ex.toFixed(1));
      dot.setAttribute('cy', ey.toFixed(1));
      dot.setAttribute('r', (3.2 * s).toFixed(2));
    };
    type Note = { leader: SVGPathElement; dot: SVGCircleElement; rows: typeof rows };
    /** the note as it stands `p` ms into writing it: the leader, then the title, then each line */
    const writeTo = (p: number, n: Note = { leader, dot, rows }) => {
      n.leader.style.strokeDashoffset = String(1 - easeOut(clamp01(p / WRITE.leader)));
      n.dot.style.opacity = String(clamp01((p - WRITE.leader * 0.85) / 40));
      for (const r of n.rows)
        r.strip.setAttribute('width', (r.w * clamp01((p - r.at) / r.ms)).toFixed(1));
    };
    /** a copy of the note as it stands at `p`, rubbed out (last line first) while the next is written */
    const rubOut = (p0: number) => {
      const clip = reveal.cloneNode(true) as SVGClipPathElement;
      clip.id = 'pcd-note-clip-2';
      clip.removeAttribute('data-reveal');
      reveal.after(clip);
      const copy = note.cloneNode(true) as SVGGElement;
      copy.querySelector('[clip-path]')!.setAttribute('clip-path', 'url(#pcd-note-clip-2)');
      note.after(copy);
      const n: Note = {
        leader: copy.querySelector<SVGPathElement>('[data-leader]')!,
        dot: copy.querySelector<SVGCircleElement>('[data-dot]')!,
        rows: rows.map((r, k) => ({ ...r, strip: clip.children[k] as SVGRectElement })),
      };
      const halt = tween(RUB_OUT, (u) => writeTo(p0 * (1 - u), n));
      return () => {
        halt();
        copy.remove();
        clip.remove();
      };
    };

    let cur = -1, // the part out (or coming out, or going back) on track 1
      t = 0,
      p = 0,
      stop = () => {};
    /** a part going back on track 2 while the next comes out: where it is, and done with it */
    let old: { n: number; t: number; end: () => void } | null = null;
    /** hovered while both tracks are busy: comes out as soon as the one going back is home */
    let next = -1;

    /** the board is going back: the rest of it stops being the board's */
    const boardGoes = () => svg.removeAttribute('data-board');

    const home = () => {
      stop();
      if (cur >= 0) {
        setScene(whole);
        lift(hovers[cur].mover, false);
      }
      show(note, false);
      cur = -1;
      t = 0;
      p = 0;
    };
    /** the part that's out slides back in under what's in front of it, its note rubbed out */
    const back = () => {
      stop();
      if (cur === B) boardGoes();
      const n = cur,
        { hv, mover } = hovers[n];
      const t0 = t,
        p0 = p;
      stop = tween(
        SLIDE_BACK,
        (u) => {
          t = t0 * (1 - easeInOut(u));
          place(mover, t, keyOf(t, hv.pull));
          writeTo((p = p0 * (1 - clamp01((u * SLIDE_BACK) / RUB_OUT)))); // rubbed out, last line first
        },
        () => cur === n && home(),
      );
    };
    /** the same, on track 2, so the next part can come out on track 1 meanwhile */
    const sendBack = () => {
      old?.end(); // a third part in quick succession: the one before is home already, near enough
      stop();
      if (cur === B) boardGoes();
      const n = cur,
        { hv, mover } = hovers[n];
      const t0 = t;
      free(T1);
      lift(mover, true, T2);
      place(mover, t0, keyOf(t0, hv.pull), T2);
      const unwrite = rubOut(p);
      const o = { n, t: t0, end: () => {} };
      const dim = one<SVGGElement>('.pcd-dim');
      const halt = tween(
        SLIDE_BACK,
        (u) => {
          o.t = t0 * (1 - easeInOut(u));
          place(mover, o.t, keyOf(o.t, hv.pull), T2);
          // it fades into the dimmed rest as it goes, so nothing snaps when it lands
          const to = Number(getComputedStyle(dim).opacity);
          T2.up.style.opacity = (1 - (1 - to) * easeInOut(u)).toFixed(3);
        },
        () => {
          o.end();
          if (next >= 0) {
            const m = next;
            next = -1;
            enter(m);
          }
        },
      );
      o.end = () => {
        halt();
        unwrite();
        old = null;
        T2.up.style.removeProperty('opacity');
        lift(mover, false, T2);
      };
      old = o;
      cur = -1;
    };
    const enter = (n: number) => {
      svg.setAttribute('data-focus', '');
      next = -1;
      // a third part while two are moving: the one that's out starts back now, this one
      // follows as soon as the first is home (nothing snaps home)
      if (old && old.n !== n && cur >= 0 && cur !== n) {
        next = n;
        back();
        return;
      }
      const { hv, mover } = hovers[n];
      if (cur !== n) {
        // back over the one going back: it comes out again from where it's got to
        let t0 = 0;
        if (old?.n === n) {
          t0 = old.t;
          old.end();
        }
        // another part is out: it goes back as this one comes out
        if (cur >= 0) sendBack();
        cur = n;
        // the board picked: all of it is the board's
        if (n === B) svg.setAttribute('data-board', '');
        setScene(d.stages + n);
        lift(mover, true);
        // coming out, it's in front of the one going back; the motherboard sits behind them all
        if (old && hv.id === 'motherboard') cross(true, 2);
        place(mover, t0, keyOf(t0, hv.pull));
        t = t0;
        p = 0;
        writeNote(n);
        writeTo(0);
        show(note);
      }
      stop();
      const t0 = t,
        p0 = p,
        ms = Math.max(SLIDE_OUT, written - p0);
      stop = tween(ms, (u) => {
        t = t0 + (hv.pull - t0) * easeOut(clamp01((u * ms) / SLIDE_OUT));
        place(mover, t, keyOf(t, hv.pull));
        writeTo((p = Math.min(written, p0 + u * ms)));
      });
    };
    const leave = (n: number) => {
      if (next === n) {
        next = -1;
        svg.removeAttribute('data-focus');
      }
      if (cur !== n) return;
      svg.removeAttribute('data-focus');
      back();
    };

    // auto: the parts in turn, each held out a while; a hover takes over, and gives it back
    // once the pointer has been off the parts for a while
    let shown = -1, // the part auto showed (or was last hovered): auto goes on from the next
      autoTimer = 0,
      idleTimer = 0;
    const tick = () => {
      autoTimer = window.setTimeout(tick, HOLD);
      if (document.hidden) return; // nothing to see: don't pile up slides
      shown = (shown + 1) % H;
      enter(shown);
    };
    const startAuto = (wait: number) => {
      clearTimeout(idleTimer);
      clearTimeout(autoTimer);
      autoTimer = window.setTimeout(tick, wait);
    };
    const toManual = () => {
      clearTimeout(autoTimer);
      clearTimeout(idleTimer);
    };
    offs.push(toManual);

    const leaveFor = (n: number) => {
      leave(n);
      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => startAuto(0), IDLE);
    };
    const onBoard = (e: PointerEvent) =>
      (e.relatedTarget as Element | null)?.closest?.(`[data-hit="${B}"]`);
    const listen = (el: Element, on: () => void, off: (e: PointerEvent) => void) => {
      el.addEventListener('pointerenter', on);
      el.addEventListener('pointerleave', off as EventListener);
      offs.push(() => {
        el.removeEventListener('pointerenter', on);
        el.removeEventListener('pointerleave', off as EventListener);
      });
    };
    for (const hit of all<SVGPolygonElement>('[data-hit]')) {
      const n = Number(hit.dataset.hit);
      listen(
        hit,
        () => {
          toManual();
          shown = n;
          enter(n);
        },
        // onto the rest of the board: still the board
        (e) => !(n === B && onBoard(e)) && leaveFor(n),
      );
    }
    offs.push(() => {
      stop();
      old?.end();
    });
    startAuto(FIRST);
  };

  if (opt.instant) {
    show(layer('construction'));
    setScene(whole);
    show(layer('dims'));
    if (!opt.still) hover();
  } else {
    // 1. construction lines, then the empty case, long outlines first
    show(layer('construction'));
    drawOn(all<SVGPathElement>('path', layer('construction')), 350, 320);
    at(250, () => {
      setScene(0);
      const lines = all<SVGPathElement>('path', slots[0]).sort(
        (a, b) =>
          Number(b.getAttribute('stroke-width')) - Number(a.getAttribute('stroke-width')) ||
          reach(b.getAttribute('d')!) - reach(a.getAttribute('d')!),
      );
      drawOn(lines, 1100, 280);
    });
    // 2. the parts, one install at a time (the CPU, RAM and SSD together): drawn outside the open side, slid in, landed
    const T0 = 1500,
      DRAWN = 330,
      SLIDE = 470,
      STEP = 830,
      K = d.keys.in;
    installs.forEach((m, k) => {
      const i = m.ids[m.ids.length - 1], // once it's in, the scene up to here
        T = T0 + k * STEP;
      at(T, () => {
        lift(m, true);
        place(m, 1, 0);
        drawOn(
          m.ids.flatMap((j) => all<SVGPathElement>('path', slots[j])),
          160,
          220,
        );
      });
      at(T + DRAWN, () =>
        tween(
          SLIDE,
          (u) => {
            const t = 1 - easeInOut(u);
            place(m, t, Math.round((1 - t) * (K - 1)));
          },
          () => {
            scene = i;
            lift(m, false);
          },
        ),
      );
    });
    // 3. dimensions, then it's yours to hover
    const END = T0 + installs.length * STEP + 150;
    at(END, () => {
      show(layer('dims'));
      drawOn(all<SVGPathElement>('path', layer('dims')), 350, 260);
      all('text', layer('dims')).forEach((t) => fade(t, 500, 1));
    });
    at(END + 700, hover);
  }

  return () => {
    dead = true;
    timers.forEach(clearTimeout);
    anims.forEach((a) => a.cancel());
    offs.forEach((f) => f());
  };
}
