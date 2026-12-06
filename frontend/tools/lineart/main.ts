import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import '@fontsource/architects-daughter';

/**
 * Line-art lab: draws the PC (public/models) as a hand-drafted technical drawing for the
 * hero sheet, and saves what the hero needs to animate it as src/points/pc-drawing.json.
 *
 * The hero builds the PC: the empty case draws itself, then each part is drawn outside and
 * slides straight in through the open side. Hovering a part later pulls it out a little.
 *
 * Every part is drawn once, on its own (its own hidden lines removed), and those strokes
 * never change: what hides one part behind another is a mask. So a line can be covered or
 * uncovered as parts come and go, but it's never redrawn (redrawn, it would come out with a
 * different hand wobble). We save:
 *   - parts: each part's strokes; per scene, the region where the other parts in it are in
 *     front of it (`own`, deduplicated, `ownAt` per scene).
 *   - installs: what slides in at once (the CPU, RAM and SSD go onto the board together),
 *     its silhouette and per keyframe (K of them) where the scene is in front of it.
 *   - scenes: which parts each scene shows: the case with parts 1..s (s = 0..7); the
 *     finished PC without each hover (shown while it's out); each hover on its own, then
 *     each install of more than one part on its own (what covers what inside it, as it
 *     moves as one).
 *   - hovers: what can be hovered (the motherboard comes out with what's mounted on it: the
 *     CPU, RAM and SSD are too small to pick on their own), how far it comes out, its
 *     silhouette and per keyframe (PK of them) where the scene is in front of it.
 *   - dims: the case's dimensions; construction lines.
 *
 * Pipeline: edges in 3D (outlines + creases) → hidden-line removal against a depth render →
 * join into strokes → redraw each stroke by hand (overshoot, bow, the odd double pass).
 *
 * URL options: az, el (view angles, deg), min (shortest stroke kept), crease (deg);
 * preview: ?scene=n, ?install=i&key=j (an install going in, at a keyframe), or ?hover=h&key=j
 * (silhouette in blue, where the scene is in front in red); &cover shows the scene's masks.
 */

const params = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(params.get(k) ?? d);

type V3 = [number, number, number];
// build order: the case first, then the parts in the order a builder puts them in
const IN: V3 = [0.25, 0, 0]; // every part slides in straight through the open side (+X)
const PARTS: { id: string; file: string; off: V3 }[] = [
  { id: 'case', file: 'pc-case.glb', off: [0, 0, 0] },
  { id: 'motherboard', file: 'motherboard.glb', off: IN },
  { id: 'cpu', file: 'cpu.glb', off: IN },
  { id: 'ram', file: 'ram.glb', off: IN },
  { id: 'ssd', file: 'ssd.glb', off: IN },
  { id: 'cooler', file: 'cooler.glb', off: IN },
  { id: 'gpu', file: 'gpu.glb', off: IN },
  { id: 'psu', file: 'psu.glb', off: IN },
];
// what can be hovered, and how far it comes out (of its slide in). The motherboard only
// lifts a little: the cooler and graphics card are mounted in front of it.
const HOVERS: { id: string; parts: number[]; pull: number }[] = [
  { id: 'motherboard', parts: [1, 2, 3, 4], pull: 0.2 },
  { id: 'cooler', parts: [5], pull: 0.3 },
  { id: 'gpu', parts: [6], pull: 0.3 },
  { id: 'psu', parts: [7], pull: 0.3 },
];
const BOARD = 0; // the motherboard's hover
// what slides in at once, after the case: the CPU, RAM and SSD go onto the board together
const INSTALLS: number[][] = [[1], [2, 3, 4], [5], [6], [7]];
const K = 20; // keyframes going in (t from 1, outside, to 0, home)
const PK = 16; // keyframes coming out on hover (t from 0 to its pull)
const LOW = 4; // silhouettes are traced at 1/LOW of the depth resolution
const MID = 2; // what covers what, at 1/MID (the same for moving parts as at rest, so nothing jumps as one lands)
const AZ = THREE.MathUtils.degToRad(num('az', 40));
const EL = THREE.MathUtils.degToRad(num('el', 20));
const CREASE = Math.cos(THREE.MathUtils.degToRad(num('crease', 38)));
const MIN_LEN = num('min', 4);
const VB = 1000; // drawing units across the raw render
const RES = 2400; // depth buffer width, px
const TXT = 1.8; // lettering relative to the lines (the drawing is shown ~half size)

// ---------- helpers ----------

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
type Rng = () => number;
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
const r1 = (n: number) => Math.round(n * 10) / 10;

type P = { x: number; y: number };
type Seg = { a: P; b: P; kind: number; part: number };
type Line = { pts: P[]; kind: number; part: number };
type Stroke = { d: string; w: number; o: number };

// ---------- scene ----------

const loader = new GLTFLoader();
const scene = new THREE.Scene();
const roots: THREE.Object3D[] = [];
for (const p of PARTS) {
  const o = (await loader.loadAsync(`/models/${p.file}`)).scene;
  scene.add(o);
  roots.push(o);
}
scene.updateMatrixWorld(true);

const toCam = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL));
// frame everything: installed, and each part where it is drawn before it slides in
const box = new THREE.Box3().setFromObject(scene);
for (const [i, p] of PARTS.entries()) box.union(new THREE.Box3().setFromObject(roots[i]).translate(new THREE.Vector3(...p.off)));
const center = box.getCenter(new THREE.Vector3());
const camera = new THREE.OrthographicCamera();
camera.position.copy(center).addScaledVector(toCam, 3);
camera.lookAt(center);
camera.updateMatrixWorld(true);
{
  const inv = camera.matrixWorldInverse, b = new THREE.Box3();
  for (let i = 0; i < 8; i++) b.expandByPoint(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv));
  const m = 0.03;
  Object.assign(camera, { left: b.min.x - m, right: b.max.x + m, bottom: b.min.y - m, top: b.max.y + m, near: -b.max.z - m, far: -b.min.z + m });
  camera.updateProjectionMatrix();
}
const W = RES, H = Math.round((RES * (camera.top - camera.bottom)) / (camera.right - camera.left));
const S = VB / W;

const project = (v: THREE.Vector3) => {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * W, y: (p.y * 0.5 + 0.5) * H, z: p.z };
};
const toVB = (x: number, y: number): P => ({ x: x * S, y: (H - y) * S });
const proj2 = (v: THREE.Vector3) => {
  const p = project(v);
  return toVB(p.x, p.y);
};

// ---------- 1. edges in 3D ----------

type Edge3 = { a: THREE.Vector3; b: THREE.Vector3; kind: number; part: number };
function edgesOf(root: THREE.Object3D, part: number): Edge3[] {
  const out: Edge3[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
    const keyToId = new Map<string, number>(), verts: THREE.Vector3[] = [], remap = new Int32Array(pos.count);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const k = `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}`;
      let id = keyToId.get(k);
      if (id === undefined) {
        id = verts.length;
        keyToId.set(k, id);
        verts.push(v.clone());
      }
      remap[i] = id;
    }
    const N = verts.length, normals: THREE.Vector3[] = [], edgeFaces = new Map<number, number[]>();
    const tris = (idx ? idx.count : pos.count) / 3;
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const at = (k: number) => remap[idx ? idx.getX(k) : k];
    for (let t = 0; t < tris; t++) {
      const i0 = at(3 * t), i1 = at(3 * t + 1), i2 = at(3 * t + 2);
      if (i0 === i1 || i1 === i2 || i0 === i2) continue;
      const n = e1.subVectors(verts[i1], verts[i0]).clone().cross(e2.subVectors(verts[i2], verts[i0]));
      if (n.lengthSq() < 1e-16) continue;
      const f = normals.push(n.normalize()) - 1;
      for (const [x, y] of [[i0, i1], [i1, i2], [i2, i0]]) {
        const k = x < y ? x * N + y : y * N + x;
        const l = edgeFaces.get(k);
        if (l) l.push(f);
        else edgeFaces.set(k, [f]);
      }
    }
    for (const [k, fs] of edgeFaces) {
      let kind = -1;
      if (fs.length === 1) kind = 0;
      else {
        let crease = false, sil = false;
        for (let i = 0; i < fs.length; i++)
          for (let j = i + 1; j < fs.length; j++) {
            const ni = normals[fs[i]], nj = normals[fs[j]];
            if (ni.dot(nj) < CREASE) crease = true;
            if (ni.dot(toCam) > 0 !== nj.dot(toCam) > 0) sil = true;
          }
        kind = sil ? 0 : crease ? 1 : -1;
      }
      if (kind >= 0) out.push({ a: verts[Math.floor(k / N)], b: verts[k % N], kind, part });
    }
  });
  return out;
}

const t0 = performance.now();
const edgesByPart = roots.map((r, i) => edgesOf(r, i));

// ---------- 2. hidden-line removal ----------

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
scene.overrideMaterial = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: 'varying float vZ; void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vZ = p.z / p.w; gl_Position = p; }',
  fragmentShader: 'varying float vZ; void main(){ gl_FragColor = vec4(vZ, 0.0, 0.0, 1.0); }',
});
type Crop = { x0: number; y0: number; x1: number; y1: number };
const rtLow = new THREE.WebGLRenderTarget(Math.ceil(W / LOW), Math.ceil(H / LOW), { type: THREE.FloatType });
const rtMid = new THREE.WebGLRenderTarget(Math.ceil(W / MID), Math.ceil(H / MID), { type: THREE.FloatType });
/** render the given parts' depth into a target and read back (a crop of) it */
function readDepth(parts: number[], target: THREE.WebGLRenderTarget, crop?: Crop) {
  const tw = target.width, th = target.height;
  const c = crop ? { x0: Math.max(0, crop.x0), y0: Math.max(0, crop.y0), x1: Math.min(tw, crop.x1), y1: Math.min(th, crop.y1) } : { x0: 0, y0: 0, x1: tw, y1: th };
  roots.forEach((r, i) => (r.visible = parts.includes(i)));
  renderer.setRenderTarget(target);
  renderer.setClearColor(0xffffff, 1);
  renderer.clear();
  renderer.render(scene, camera);
  const w = c.x1 - c.x0, h = c.y1 - c.y0;
  const buf = new Float32Array(Math.max(1, w * h) * 4);
  if (w > 0 && h > 0) renderer.readRenderTargetPixels(target, c.x0, c.y0, w, h, buf);
  renderer.setRenderTarget(null);
  roots.forEach((r) => (r.visible = true));
  return { c, w, h, buf, at: (x: number, y: number) => (x < c.x0 || y < c.y0 || x >= c.x1 || y >= c.y1 ? 1 : buf[((y - c.y0) * w + (x - c.x0)) * 4]) };
}
type Depth = (x: number, y: number) => number;
const depthOf = (parts: number[], crop?: Crop): Depth => readDepth(parts, rt, crop).at;

const EPS = 0.004;
/** the visible bits of edges; `at` moves them on screen (px, and depth) before testing */
function visibleSegs(edges: Edge3[], depth: Depth, at = { x: 0, y: 0, z: 0 }): Seg[] {
  const depthAt = (x: number, y: number) => {
    const cx = Math.round(x), cy = Math.round(y);
    let m = -Infinity;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const px = Math.min(W - 1, Math.max(0, cx + dx)), py = Math.min(H - 1, Math.max(0, cy + dy));
        m = Math.max(m, depth(px, py));
      }
    return m;
  };
  const out: Seg[] = [];
  for (const e of edges) {
    const a = project(e.a), b = project(e.b);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 0.5) continue;
    const n = Math.max(2, Math.ceil(len));
    let run: number | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      const vis = z + at.z <= depthAt(x + at.x, y + at.y) + EPS;
      if (vis && run === null) run = t;
      if ((!vis || i === n) && run !== null) {
        const t1 = vis ? t : (i - 1) / n;
        if ((t1 - run) * len >= 1.5)
          out.push({ a: toVB(a.x + (b.x - a.x) * run, a.y + (b.y - a.y) * run), b: toVB(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1), kind: e.kind, part: e.part });
        run = null;
      }
    }
  }
  return out;
}

// ---------- 3. join into strokes ----------

const Q = 0.7;
const JOIN = Math.cos(THREE.MathUtils.degToRad(32));
function rdp(pts: P[], tol: number): P[] {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1];
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  let idx = -1, dmax = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((pts[i].x - a.x) * dy - (pts[i].y - a.y) * dx) / l;
    if (d > dmax) {
      dmax = d;
      idx = i;
    }
  }
  if (dmax <= tol) return [a, b];
  return [...rdp(pts.slice(0, idx + 1), tol).slice(0, -1), ...rdp(pts.slice(idx), tol)];
}
const plen = (pts: P[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);

function chain(segs: Seg[]): Line[] {
  const keyOf = (p: P) => `${Math.round(p.x / Q)},${Math.round(p.y / Q)}`;
  const ends = new Map<string, number[]>();
  segs.forEach((s, i) => {
    for (const p of [s.a, s.b]) {
      const kx = Math.round(p.x / Q), ky = Math.round(p.y / Q);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const k = `${kx + dx},${ky + dy}`;
          const l = ends.get(k);
          if (l) l.push(i);
          else ends.set(k, [i]);
        }
    }
  });
  const used = new Uint8Array(segs.length);
  const near = (p: P, q: P) => Math.hypot(p.x - q.x, p.y - q.y) < Q * 1.5;
  const extend = (pts: P[], s0: Seg) => {
    let kind = 9;
    for (;;) {
      const tail = pts[pts.length - 1], prev = pts[pts.length - 2];
      const dx = tail.x - prev.x, dy = tail.y - prev.y, dl = Math.hypot(dx, dy) || 1;
      let best = -1, bestDot = JOIN, bestFar: P | null = null;
      for (const j of ends.get(keyOf(tail)) ?? []) {
        const s = segs[j];
        if (used[j] || s.part !== s0.part) continue;
        const [nearP, farP] = near(s.a, tail) ? [s.a, s.b] : near(s.b, tail) ? [s.b, s.a] : [null, null];
        if (!nearP || !farP) continue;
        const ex = farP.x - nearP.x, ey = farP.y - nearP.y, el = Math.hypot(ex, ey) || 1;
        const d = (dx * ex + dy * ey) / (dl * el);
        if (d > bestDot) {
          bestDot = d;
          best = j;
          bestFar = farP;
        }
      }
      if (best < 0 || !bestFar) return kind;
      used[best] = 1;
      kind = Math.min(kind, segs[best].kind);
      pts.push(bestFar);
    }
  };
  const lines: Line[] = [];
  segs.forEach((s, i) => {
    if (used[i]) return;
    used[i] = 1;
    const fwd = [s.a, s.b];
    const k1 = extend(fwd, s);
    const back = [fwd[1], fwd[0]];
    const k2 = extend(back, s);
    const simple = rdp([...back.slice(2).reverse(), ...fwd], 0.45);
    const kind = Math.min(s.kind, k1, k2);
    if (plen(simple) < (kind === 0 ? MIN_LEN : MIN_LEN * 1.6)) return;
    lines.push({ pts: simple, kind, part: s.part });
  });
  return lines;
}

// ---------- 4. by hand ----------

const jit = (rng: Rng, a: number) => (rng() - 0.5) * 2 * a;
/** a ruled line, drawn by hand: overshoots, a slight bow, never quite on the mark */
function handLine(rng: Rng, a: P, b: P, opt: { over?: number; bow?: number; wob?: number } = {}) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  const over = opt.over ?? 2.5, wob = opt.wob ?? 0.5;
  const o0 = rng() < 0.25 ? -rng() * 0.8 : rng() * over, o1 = rng() < 0.25 ? -rng() * 0.8 : rng() * over;
  const s = { x: a.x - ux * o0 + px * jit(rng, wob), y: a.y - uy * o0 + py * jit(rng, wob) };
  const e = { x: b.x + ux * o1 + px * jit(rng, wob), y: b.y + uy * o1 + py * jit(rng, wob) };
  const bow = jit(rng, Math.min(len * (opt.bow ?? 0.008), 2.4));
  const c = { x: (s.x + e.x) / 2 + px * bow, y: (s.y + e.y) / 2 + py * bow };
  return `M${f1(s.x)},${f1(s.y)} Q${f1(c.x)},${f1(c.y)} ${f1(e.x)},${f1(e.y)}`;
}
/**
 * A freehand curve through points: a slow wander, smoothed. Each handle reaches at most a
 * third of the shorter segment either side, so a long edge next to a short one stays
 * straight instead of swinging wide (and never loops back on itself).
 */
function handCurve(rng: Rng, pts: P[], wob = 0.45) {
  const ph = rng() * 6, fq = 0.15 + rng() * 0.2;
  const q = pts.map((p, i) => {
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x, dy = next.y - prev.y, l = Math.hypot(dx, dy) || 1;
    const o = Math.sin(i * fq * 3 + ph) * wob;
    return { x: p.x - (dy / l) * o, y: p.y + (dx / l) * o };
  });
  const n = q.length;
  const dist = (i: number) => Math.hypot(q[i + 1].x - q[i].x, q[i + 1].y - q[i].y); // segment i → i+1
  const dir = (i: number) => {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  let d = `M${f1(q[0].x)},${f1(q[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const L = dist(i);
    const h1 = Math.min(L, i > 0 ? dist(i - 1) : L) / 3, h2 = Math.min(L, i + 2 < n ? dist(i + 1) : L) / 3;
    const t1 = dir(i), t2 = dir(i + 1);
    d += ` C${f1(q[i].x + t1.x * h1)},${f1(q[i].y + t1.y * h1)} ${f1(q[i + 1].x - t2.x * h2)},${f1(q[i + 1].y - t2.y * h2)} ${f1(q[i + 1].x)},${f1(q[i + 1].y)}`;
  }
  return d;
}
/**
 * A polyline split where it turns sharply: a draftsman lifts the pencil at a corner. Any
 * turn past CORNER is one; so is a gentler turn between two long runs (a box edge seen at an
 * angle), where a curve would round it off. Rings and fans turn a little at every point.
 */
const CORNER = Math.cos(THREE.MathUtils.degToRad(40));
const BEND = Math.cos(THREE.MathUtils.degToRad(25)), RUN = 12;
function atCorners(pts: P[]): P[][] {
  const out: P[][] = [[pts[0]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y;
    const cos = (ux * vx + uy * vy) / ((Math.hypot(ux, uy) || 1) * (Math.hypot(vx, vy) || 1));
    out[out.length - 1].push(b);
    if (cos < CORNER || (cos < BEND && Math.min(Math.hypot(ux, uy), Math.hypot(vx, vy)) > RUN)) out.push([b]);
  }
  out[out.length - 1].push(pts[pts.length - 1]);
  return out;
}
/** a line's strokes, jittered by a seed from its own geometry: the same edge always draws the same */
function draw(l: Line, dx = 0, dy = 0): Stroke[] {
  const pts = l.pts.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  const key = `${l.part}|${l.kind}|${l.pts.map((p) => `${Math.round(p.x * 2)},${Math.round(p.y * 2)}`).join(';')}`;
  const rng = mulberry32(hash(key));
  const len = plen(pts), heavy = l.kind === 0;
  const w = Math.round((heavy ? 1.35 : 0.65) * (len < 12 ? 0.8 : 1) * 100) / 100;
  const o = Math.round((heavy ? 0.82 + rng() * 0.18 : 0.45 + rng() * 0.22) * 100) / 100;
  const out: Stroke[] = [];
  for (const q of atCorners(pts)) {
    const straight = q.length === 2;
    out.push({ d: straight ? handLine(rng, q[0], q[1], { over: heavy ? 3 : 1.5 }) : handCurve(rng, q), w, o });
    if (heavy && straight && plen(q) > 40 && rng() < 0.3) out.push({ d: handLine(rng, q[0], q[1], { over: 4, wob: 0.9 }), w: Math.round(w * 70) / 100, o: Math.round(o * 55) / 100 });
  }
  return out;
}

// ---------- 5. scenes ----------

const N_STAGES = PARTS.length; // scene s < N_STAGES: the case and parts 1..s installed
const ALL = PARTS.map((_, i) => i);
const SCENES: number[][] = [
  ...ALL.map((s) => ALL.filter((i) => i <= s)),
  ...HOVERS.map((h) => ALL.filter((i) => !h.parts.includes(i))), // N_STAGES + n: the PC without hover n
  ...HOVERS.map((h) => h.parts), // N_STAGES + HOVERS.length + n: hover n on its own
  ...INSTALLS.filter((ids) => ids.length > 1), // then each install of more than one part on its own
];
const sceneParts = (s: number) => SCENES[s];
// the finished PC as drawn (for the hover targets: what of each part you can see)
const finalLines = chain(visibleSegs(ALL.flatMap((i) => edgesByPart[i]), depthOf(ALL)));

// ---------- 6. parts on the move ----------

function hull(pts: P[]): P[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: P[] = [], up: P[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (const q of [...p].reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
function grow(h: P[], by: number) {
  const cx = h.reduce((s, p) => s + p.x, 0) / h.length, cy = h.reduce((s, p) => s + p.y, 0) / h.length;
  return h.map((p) => {
    const dx = p.x - cx, dy = p.y - cy, l = Math.hypot(dx, dy) || 1;
    return [r1(p.x + (dx / l) * by), r1(p.y + (dy / l) * by)];
  });
}

/** outline of a 0/1 grid (marching squares), as closed loops in grid units */
function contours(g: Uint8Array, gw: number, gh: number): P[][] {
  const v = (x: number, y: number) => (x < 0 || y < 0 || x >= gw || y >= gh ? 0 : g[y * gw + x]);
  const next = new Map<string, string>(), pt = new Map<string, P>();
  const key = (x2: number, y2: number) => `${x2},${y2}`;
  const add = (ax: number, ay: number, bx: number, by: number) => {
    // midpoints on the doubled grid, so they stay integers
    const a = key(ax, ay), b = key(bx, by);
    pt.set(a, { x: ax / 2, y: ay / 2 });
    pt.set(b, { x: bx / 2, y: by / 2 });
    next.set(a, b);
  };
  for (let y = -1; y < gh; y++)
    for (let x = -1; x < gw; x++) {
      const c = (v(x, y) << 3) | (v(x + 1, y) << 2) | (v(x + 1, y + 1) << 1) | v(x, y + 1);
      if (c === 0 || c === 15) continue;
      // edge midpoints of the cell: top, right, bottom, left (doubled coords)
      const T = [2 * x + 1, 2 * y], R = [2 * x + 2, 2 * y + 1], B = [2 * x + 1, 2 * y + 2], L = [2 * x, 2 * y + 1];
      const seg = (a: number[], b: number[]) => add(a[0], a[1], b[0], b[1]);
      // oriented so inside is on one side; saddles split
      switch (c) {
        case 1: seg(L, B); break;
        case 2: seg(B, R); break;
        case 3: seg(L, R); break;
        case 4: seg(R, T); break;
        case 5: seg(L, T); seg(R, B); break;
        case 6: seg(B, T); break;
        case 7: seg(L, T); break;
        case 8: seg(T, L); break;
        case 9: seg(T, B); break;
        case 10: seg(T, R); seg(B, L); break;
        case 11: seg(T, R); break;
        case 12: seg(R, L); break;
        case 13: seg(R, B); break;
        case 14: seg(B, L); break;
      }
    }
  const loops: P[][] = [], seen = new Set<string>();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop: P[] = [];
    let k: string | undefined = start;
    while (k && !seen.has(k)) {
      seen.add(k);
      loop.push(pt.get(k)!);
      k = next.get(k);
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

const offV = (i: number) => new THREE.Vector3(...PARTS[i].off);
const shift2 = PARTS.map((_, i) => {
  const o = proj2(new THREE.Vector3()), b = proj2(offV(i));
  return { x: b.x - o.x, y: b.y - o.y };
});
const inT = (j: number) => 1 - j / (K - 1);
const outT = (j: number, pull: number) => (pull * j) / (PK - 1);

/** a region of the low-res depth grid as an SVG path (loops simplified), in drawing units */
function regionPath(g: Uint8Array, gw: number, gh: number, c: Crop, lv = LOW) {
  // a cell of slack round it, for the width of the lines
  const gd = g.slice();
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++)
      if (!g[y * gw + x] && ((x > 0 && g[y * gw + x - 1]) || (x < gw - 1 && g[y * gw + x + 1]) || (y > 0 && g[(y - 1) * gw + x]) || (y < gh - 1 && g[(y + 1) * gw + x]))) gd[y * gw + x] = 1;
  return contours(gd, gw, gh)
    .map((loop) => {
      const q = loop.map((p) => {
        return toVB((c.x0 + p.x + 0.5) * lv, (c.y0 + p.y + 0.5) * lv);
      });
      // closed: simplify the two halves either side of the point farthest from the start
      let far = 0;
      q.forEach((p, k) => Math.hypot(p.x - q[0].x, p.y - q[0].y) > Math.hypot(q[far].x - q[0].x, q[far].y - q[0].y) && (far = k));
      return [...rdp(q.slice(0, far + 1), 1).slice(0, -1), ...rdp([...q.slice(far), q[0]], 1).slice(0, -1)];
    })
    // specks (a few cells where two surfaces nearly touch) aren't worth a path
    .filter((q) => q.length > 2 && Math.abs(q.reduce((a, p, k) => a + p.x * q[(k + 1) % q.length].y - q[(k + 1) % q.length].x * p.y, 0)) / 2 > 3)
    .map((q) => `M${q.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join('L')}Z`)
    .join('');
}
/** the parts' screen box at their current position, in px at 1/lv, with a margin */
function lowCrop(ids: number[], lv = LOW): Crop {
  const bb = new THREE.Box3();
  for (const i of ids) bb.expandByObject(roots[i]);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let c = 0; c < 8; c++) {
    const q = project(new THREE.Vector3(c & 1 ? bb.max.x : bb.min.x, c & 2 ? bb.max.y : bb.min.y, c & 4 ? bb.max.z : bb.min.z));
    x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
  }
  // room for the strokes' overshoot and the slack round the lines
  const m = Math.ceil(OVER / S / lv) + 4;
  return { x0: Math.floor(x0 / lv) - m, y0: Math.floor(y0 / lv) - m, x1: Math.ceil(x1 / lv) + m, y1: Math.ceil(y1 / lv) + m };
}

const move = (ids: number[], t: number) =>
  ids.forEach((i) => {
    roots[i].position.copy(offV(i).multiplyScalar(t));
    roots[i].updateMatrixWorld(true);
  });
/** the silhouette of some parts at home */
function outlineOf(ids: number[]) {
  const home = readDepth(ids, rtLow, lowCrop(ids));
  const sil = new Uint8Array(home.w * home.h);
  for (let k = 0; k < sil.length; k++) sil[k] = home.buf[k * 4] < 0.9999 ? 1 : 0;
  return regionPath(sil, home.w, home.h, home.c);
}
/** how far a hand-drawn line can run past its ends (handLine's overshoot, and its wobble) */
const OVER = 5;
/**
 * The parts' edges as they are now, drawn into a depth grid at 1/lv (nearest wins), each
 * run on past its ends by the overshoot. Strokes follow edges, not surfaces: an edge seen
 * almost edge-on has next to no surface in the depth render, and a stroke overshoots its
 * corner. Either way, what's in front has to hide the stroke too.
 */
function edgeDepth(ids: number[], lv: number, c: Crop, w: number, h: number) {
  const g = new Float32Array(w * h).fill(1);
  const ext = OVER / S / lv; // in cells
  for (const i of ids) {
    const sh = roots[i].position;
    for (const e of edgesByPart[i]) {
      const a = project(e.a.clone().add(sh)), b = project(e.b.clone().add(sh));
      const ax = a.x / lv - c.x0, ay = a.y / lv - c.y0, bx = b.x / lv - c.x0, by = b.y / lv - c.y0;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 1e-6) continue;
      const ux = (bx - ax) / len, uy = (by - ay) / len, n = Math.ceil((len + 2 * ext) * 2);
      for (let k = 0; k <= n; k++) {
        const d = -ext + ((len + 2 * ext) * k) / n;
        const x = Math.floor(ax + ux * d), y = Math.floor(ay + uy * d);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const z = a.z + (b.z - a.z) * Math.min(1, Math.max(0, d / len));
        if (z < g[y * w + x]) g[y * w + x] = z;
      }
    }
  }
  return g;
}
/** where `others` are in front of `ids`, as they are now (in scene coordinates) */
function coverOf(ids: number[], others: number[], lv = LOW) {
  if (!others.length) return '';
  const rt = lv === MID ? rtMid : rtLow;
  const lc = lowCrop(ids, lv);
  const me = readDepth(ids, rt, lc), them = readDepth(others, rt, lc);
  const w = me.w, h = me.h;
  // the part: its surfaces, and its edges (with the strokes' overshoot)
  const edges = edgeDepth(ids, lv, me.c, w, h);
  const base = new Float32Array(w * h);
  for (let k = 0; k < base.length; k++) base[k] = Math.min(me.buf[k * 4], edges[k]);
  // the part a little fatter than it is (nearest depth round each pixel), so its strokes
  // along its own outline, wobble and all, are covered too where something is in front
  const R = Math.round(6 / lv);
  const row = new Float32Array(w * h), zp = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 1;
      for (let dx = -R; dx <= R; dx++) if (x + dx >= 0 && x + dx < w) m = Math.min(m, base[y * w + x + dx]);
      row[y * w + x] = m;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 1;
      for (let dy = -R; dy <= R; dy++) if (y + dy >= 0 && y + dy < h) m = Math.min(m, row[(y + dy) * w + x]);
      zp[y * w + x] = m;
    }
  const g = new Uint8Array(w * h);
  for (let k = 0; k < g.length; k++) if (zp[k] < 0.9999 && them.buf[k * 4] < zp[k] - EPS) g[k] = 1;
  return regionPath(g, w, h, me.c, lv);
}
const soloStrokes = (ids: number[]) => chain(visibleSegs(ids.flatMap((i) => edgesByPart[i]), depthOf(ids))).flatMap((l) => draw(l));

type PartOut = { id: string; strokes: Stroke[]; own: string[]; ownAt: number[]; off?: number[] };
const parts: PartOut[] = PARTS.map((p, i) => {
  // at rest, in each scene it's in: where the rest of that scene covers it
  const own: string[] = [];
  const ownAt = SCENES.map((sc) => {
    if (!sc.includes(i)) return -1;
    const c = coverOf([i], sc.filter((k) => k !== i), MID);
    if (!c) return -1;
    const k = own.indexOf(c);
    return k >= 0 ? k : own.push(c) - 1;
  });
  const base = { id: p.id, strokes: soloStrokes([i]), own, ownAt };
  return i === 0 ? base : { ...base, off: [r1(shift2[i].x), r1(shift2[i].y)] };
});
// sliding in: past the parts already in; `alone` is its scene on its own (-1: one part)
const installs = INSTALLS.map((ids) => {
  const cover: string[] = [];
  for (let j = 0; j < K; j++) {
    move(ids, inT(j));
    cover.push(coverOf(ids, sceneParts(ids[0] - 1), MID));
  }
  move(ids, 0);
  const alone = ids.length > 1 ? SCENES.findIndex((sc, s) => s >= N_STAGES + 2 * HOVERS.length && sc.join() === ids.join()) : -1;
  return { parts: ids, alone, outline: outlineOf(ids), cover };
});

const hovers = HOVERS.map((h, n) => {
  const cover: string[] = [];
  for (let j = 0; j < PK; j++) {
    move(h.parts, outT(j, h.pull));
    cover.push(coverOf(h.parts, sceneParts(N_STAGES + n), MID));
  }
  move(h.parts, 0);
  const placed = finalLines.filter((l) => h.parts.includes(l.part)).flatMap((l) => l.pts);
  return {
    id: h.id,
    pull: h.pull,
    parts: h.parts,
    outline: outlineOf(h.parts),
    cover,
    hit: grow(hull(placed), 1),
  };
});
// with the board out, all of it is the board's (over the cooler and graphics card too)
const boardArea = grow(hull(HOVERS[BOARD].parts.flatMap((i) => edgesByPart[i].flatMap((e) => [proj2(e.a), proj2(e.b)]))), 2);

// ---------- 7. what a draftsman adds ----------

const caseBox = new THREE.Box3().setFromObject(roots[0]);
const cb = caseBox;
const rng = mulberry32(7);
const corner = (i: number) => new THREE.Vector3(i & 1 ? cb.max.x : cb.min.x, i & 2 ? cb.max.y : cb.min.y, i & 4 ? cb.max.z : cb.min.z);
const construction: Stroke[] = [];
for (let i = 0; i < 8; i++)
  for (const bit of [1, 2, 4]) {
    if (i & bit) continue;
    const a = proj2(corner(i)), b = proj2(corner(i | bit));
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const e0 = 14 + rng() * 30, e1 = 14 + rng() * 30;
    construction.push({ d: handLine(rng, { x: a.x - (dx / l) * e0, y: a.y - (dy / l) * e0 }, { x: b.x + (dx / l) * e1, y: b.y + (dy / l) * e1 }, { over: 0, wob: 0.6 }), w: 0.5, o: 0.28 });
  }

const dims: Stroke[] = [];
const texts: { x: number; y: number; s: number; r: number; text: string }[] = [];
function dimension(a3: THREE.Vector3, b3: THREE.Vector3, away: P, gap: number, label: string) {
  const a = proj2(a3), b = proj2(b3);
  const al = Math.hypot(away.x, away.y), nx = away.x / al, ny = away.y / al;
  const A = { x: a.x + nx * gap, y: a.y + ny * gap }, B = { x: b.x + nx * gap, y: b.y + ny * gap };
  for (const [p, q] of [[a, A], [b, B]] as const) dims.push({ d: handLine(rng, { x: p.x + nx * 4, y: p.y + ny * 4 }, { x: q.x + nx * 6, y: q.y + ny * 6 }, { over: 0.5, wob: 0.3 }), w: 0.55, o: 0.6 });
  dims.push({ d: handLine(rng, A, B, { over: 0.4, wob: 0.3 }), w: 0.6, o: 0.7 });
  const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  for (const [p, s] of [[A, 1], [B, -1]] as const)
    for (const side of [1, -1]) {
      const ang = 0.32 * side;
      const tx = (ux * Math.cos(ang) - uy * Math.sin(ang)) * s, ty = (ux * Math.sin(ang) + uy * Math.cos(ang)) * s;
      dims.push({ d: handLine(rng, p, { x: p.x + tx * 8, y: p.y + ty * 8 }, { over: 0.3, wob: 0.2 }), w: 0.7, o: 0.75 });
    }
  let r = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (r > 90) r -= 180;
  if (r < -90) r += 180;
  texts.push({ x: r1((A.x + B.x) / 2 + nx * 8 * TXT), y: r1((A.y + B.y) / 2 + ny * 8 * TXT), s: 13 * TXT, r: r1(r), text: label });
}
const mm = (m: number) => `${Math.round(m * 1000)}`;
const screenDir = (from: THREE.Vector3, to: THREE.Vector3) => {
  const a = proj2(from), b = proj2(to);
  return { x: b.x - a.x, y: b.y - a.y };
};
dimension(new THREE.Vector3(cb.min.x, cb.min.y, cb.min.z), new THREE.Vector3(cb.min.x, cb.max.y, cb.min.z), screenDir(new THREE.Vector3(cb.max.x, 0, cb.min.z), new THREE.Vector3(cb.min.x, 0, cb.min.z)), 26, mm(cb.max.y - cb.min.y));
dimension(new THREE.Vector3(cb.min.x, cb.min.y, cb.min.z), new THREE.Vector3(cb.max.x, cb.min.y, cb.min.z), screenDir(new THREE.Vector3(0, 0, cb.max.z), new THREE.Vector3(0, 0, cb.min.z)), 26, mm(cb.max.x - cb.min.x));
dimension(new THREE.Vector3(cb.max.x, cb.min.y, cb.min.z), new THREE.Vector3(cb.max.x, cb.min.y, cb.max.z), screenDir(new THREE.Vector3(cb.min.x, 0, 0), new THREE.Vector3(cb.max.x, 0, 0)), 26, mm(cb.max.z - cb.min.z));

// ---------- assemble ----------

let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
const eat = (d: string, dx = 0, dy = 0) => {
  const ns = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  for (let i = 0; i + 1 < ns.length; i += 2) {
    x0 = Math.min(x0, ns[i] + dx); x1 = Math.max(x1, ns[i] + dx); y0 = Math.min(y0, ns[i + 1] + dy); y1 = Math.max(y1, ns[i + 1] + dy);
  }
};
for (const s of [...construction, ...dims]) eat(s.d);
for (const p of parts) for (const s of p.strokes) {
  eat(s.d);
  if (p.off) eat(s.d, p.off[0], p.off[1]);
}
for (const t of texts) {
  x0 = Math.min(x0, t.x - 30); x1 = Math.max(x1, t.x + 30); y0 = Math.min(y0, t.y - 30); y1 = Math.max(y1, t.y + 30);
}
const pad = 6;
const viewBox = [Math.floor(x0 - pad), Math.floor(y0 - pad), Math.ceil(x1 - x0 + pad * 2), Math.ceil(y1 - y0 + pad * 2)];
const drawing = { viewBox, stages: N_STAGES, keys: { in: K, out: PK }, scenes: SCENES, construction, parts, installs, hovers, board: BOARD, boardArea, dims, texts };

const ms = Math.round(performance.now() - t0);
document.getElementById('stats')!.textContent = `${parts.reduce((s, p) => s + p.strokes.length, 0)} strokes, ${parts.reduce((s, p) => s + p.own.length, 0)} rest masks, ${ms} ms, ${Math.round(JSON.stringify(drawing).length / 1024)} KB`;

// preview: the finished drawing, a scene (?scene=n), install i going in (?install=i&key=j) or a
// hover coming out (?hover=n&key=j); &cover tints what covers each part at rest
const showInstall = params.has('install') ? num('install', 0) : -1, showHover = params.has('hover') ? num('hover', 0) : -1, key = num('key', 0);
const scn = showInstall >= 0 ? INSTALLS[showInstall][0] - 1 : showHover >= 0 ? N_STAGES + showHover : num('scene', N_STAGES - 1);
const path = (s: Stroke) => `<path d="${s.d}" stroke-width="${s.w}" opacity="${s.o}"/>`;
const moving = (() => {
  if (showInstall >= 0) {
    const m = installs[showInstall];
    return { ids: m.parts, t: inT(key), outline: m.outline, cover: m.cover[key], alone: m.alone };
  }
  if (showHover < 0) return null;
  const h = hovers[showHover];
  return { ids: h.parts, t: outT(key, h.pull), outline: h.outline, cover: h.cover[key], alone: N_STAGES + HOVERS.length + showHover };
})();
const off2 = [r1(shift2[1].x), r1(shift2[1].y)];
/** a part at rest in scene sc: its strokes, minus what covers it */
const atRest = (i: number, sc: number) => {
  const k = parts[i].ownAt[sc], c = k >= 0 ? parts[i].own[k] : '';
  return `<mask id="m${i}" maskUnits="userSpaceOnUse" x="${viewBox[0]}" y="${viewBox[1]}" width="${viewBox[2]}" height="${viewBox[3]}"><rect x="${viewBox[0]}" y="${viewBox[1]}" width="${viewBox[2]}" height="${viewBox[3]}" fill="white"/><path d="${c}" fill="black" stroke="none"/></mask>
<g mask="url(#m${i})">${parts[i].strokes.map(path).join('')}</g>${params.has('cover') && c ? `<path d="${c}" fill="rgb(255 200 80 / 0.25)" stroke="none"/>` : ''}`;
};
const vb = `x="${viewBox[0]}" y="${viewBox[1]}" width="${viewBox[2]}" height="${viewBox[3]}"`;
const body = [
  ...construction.map((s) => path(s)),
  ...dims.map((s) => path(s)),
  `<mask id="scn" maskUnits="userSpaceOnUse" ${vb}><rect ${vb} fill="white"/>${moving ? `<path d="${moving.outline}" fill="black" stroke="none" transform="translate(${off2[0] * moving.t} ${off2[1] * moving.t})"/><path d="${moving.cover}" fill="white" stroke="none"/>` : ''}</mask>`,
  `<g mask="url(#scn)">${SCENES[scn].map((i) => atRest(i, scn)).join('')}</g>`,
  ...(moving
    ? [
        `<mask id="mv" maskUnits="userSpaceOnUse" ${vb}><rect ${vb} fill="white"/><path d="${moving.cover}" fill="black" stroke="none"/></mask>`,
        `<g mask="url(#mv)"><g transform="translate(${off2[0] * moving.t} ${off2[1] * moving.t})">${moving.ids.map((i) => (moving.alone >= 0 ? atRest(i, moving.alone).replace(/m(\d)"/g, 'a$1"').replace(/#m(\d)/g, '#a$1') : parts[i].strokes.map(path).join(''))).join('')}</g></g>`,
      ]
    : []),
].join('\n');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(' ')}" width="${Math.min(1400, viewBox[2] * 1.4)}">
<filter id="chalk" x="-5%" y="-5%" width="110%" height="110%">
<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="warp"/>
<feDisplacementMap in="SourceGraphic" in2="warp" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="ink"/>
<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="grain"/>
<feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.95" result="tooth"/>
<feComposite in="ink" in2="tooth" operator="in"/>
</filter>
<g filter="url(#chalk)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${body}
<g fill="currentColor" stroke="none" font-family="'Architects Daughter'">
${texts.map((t) => `<text x="${t.x}" y="${t.y}" font-size="${t.s}" text-anchor="middle" transform="rotate(${t.r} ${t.x} ${t.y})">${t.text}</text>`).join('\n')}
</g></g></svg>`;
document.getElementById('out')!.innerHTML = svg;
await document.fonts.ready;

document.getElementById('save')!.onclick = async () => {
  const r = await fetch('/__save?name=pc-drawing.json', { method: 'POST', body: JSON.stringify(drawing) });
  console.log(await r.text());
};
Object.assign(window, {
  __drawing: drawing,
  // checking: the correct hidden-line result for some parts, `mv` of them slid out by t
  __hlr: (ids: number[], mv: number[] = [], t = 0) => {
    move(mv, t);
    const depth = depthOf(ids);
    const o = project(new THREE.Vector3()), sh = project(offV(mv[0] ?? 1).multiplyScalar(t));
    const at = { x: sh.x - o.x, y: sh.y - o.y, z: sh.z - o.z };
    const still = ids.filter((i) => !mv.includes(i));
    const segs = [...visibleSegs(still.flatMap((i) => edgesByPart[i]), depth), ...visibleSegs(mv.flatMap((i) => edgesByPart[i]), depth, at)];
    move(mv, 0);
    const a = proj2(new THREE.Vector3()), b = proj2(offV(mv[0] ?? 1).multiplyScalar(t));
    return chain(segs).map((l) => (mv.includes(l.part) ? l.pts.map((q) => ({ x: q.x + b.x - a.x, y: q.y + b.y - a.y })) : l.pts));
  },
  __ready: true,
});
