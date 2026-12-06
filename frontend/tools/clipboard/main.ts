import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fbm, hash, mulberry32 } from '../../src/three/paper/sheet';

/**
 * Clipboard lab: renders landing window 3's clipboard lying on the mat, lit like the hero's
 * sheet, in two layers the page puts its live paper between:
 *   - public/hero/clipboard.webp: the plywood board and its shadow on the mat
 *   - public/hero/clipboard-clip.webp: the steel clip and its shadow on the paper, same frame
 *   - public/hero/clipboard-paper.webp: one sheet of bond paper, under the same light
 *   - src/points/explore-clipboard.json: image aspect, the board's rect and the paper's
 * See README.md.
 */

const params = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(params.get(k) ?? d);
const deg = (d: number) => (d * Math.PI) / 180;

// mm. World: x right, y up, z toward the bottom of the screen (the camera looks straight down)
const BW = 240,
  BD = 396,
  BT = 3.2, // plywood
  BR = 9; // its corners
const PW = 216,
  PD = 354; // legal paper
const PTOP = -BD / 2 + 24; // the paper's top edge, under the clip
const CLIP_W = 128;
const MARGIN = 30; // room round the board for its shadow

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const tex = (c: HTMLCanvasElement, srgb: boolean) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// ---------- textures ----------

/** the board's face, three maps drawn together so every mark lines up: its colour (pale birch
 *  plywood, the grain running down the board, a clear lacquer over it), its bump (the grain
 *  just raised, scratches and dents cut in) and its roughness (the lacquer's sheen, dulled
 *  where it's scratched or rubbed through at the edges) */
function boardMaps(ppm: number) {
  const w = Math.round(BW * ppm),
    h = Math.round(BD * ppm);
  const col = canvas(w, h),
    bmp = canvas(w, h),
    rgh = canvas(w, h);
  const gc = col.getContext('2d')!,
    gb = bmp.getContext('2d')!,
    gr = rgh.getContext('2d')!;
  const ci = gc.createImageData(w, h),
    bi = gb.createImageData(w, h),
    ri = gr.createImageData(w, h);
  const early = [num('wr', 226), num('wg', 196), num('wb', 150)]; // the pale wood
  const late = [num('lr', 188), num('lg', 146), num('lb', 96)]; // the grain lines
  const sm = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let py = 0; py < h; py++) {
    const y = py / ppm;
    for (let qx = 0; qx < w; qx++) {
      const x = qx / ppm;
      // rotary-cut birch: wide, wandering figure, the lines bunching and spreading
      const warp = (fbm(x * 0.012, y * 0.0025, 31, 4) - 0.5) * 60 + (fbm(x * 0.05, y * 0.008, 32, 3) - 0.5) * 2.2;
      const pitch = 4 + 5 * fbm(x * 0.008, y * 0.003, 33, 2);
      const f0 = ((x + warp) / pitch) % 1;
      const f = f0 < 0 ? f0 + 1 : f0;
      const ring = sm(0.25, 0.94, f) * (1 - sm(0.94, 1, f));
      const streak = fbm(x * 2.2, y * 0.05, 34, 3); // fine fibres down the board
      const cloud = fbm(x * 0.02, y * 0.02, 35, 3); // the veneer's own unevenness
      const pore = hash(qx, Math.floor(py / (2.5 * ppm)), 36) > 0.985 ? 1 : 0; // short dark flecks
      const t = Math.min(1, Math.max(0, ring * num('grain', 0.3) + (streak - 0.5) * 0.5 + pore * 0.25));
      const k = 1 + (cloud - 0.5) * 0.1 + (hash(qx, py, 37) - 0.5) * 0.035;
      // the edges and corners, rubbed by hands: the lacquer worn through to paler, duller wood
      const ex = Math.min(x, BW - x),
        ey = Math.min(y, BD - y);
      const corner = Math.max(0, 1 - Math.hypot(Math.max(0, 16 - ex), Math.max(0, 16 - ey)) / 16);
      const rub = Math.max(sm(3.5, 0, Math.min(ex, ey)), (1 - corner) * sm(0.35, 0.75, fbm(x * 0.15, y * 0.15, 38, 3)) * sm(14, 4, Math.min(ex, ey)));
      const i = (py * w + qx) * 4;
      for (let c = 0; c < 3; c++) {
        const v = (early[c] + (late[c] - early[c]) * t) * k;
        ci.data[i + c] = Math.min(255, v + rub * (240 - v) * 0.22);
      }
      ci.data[i + 3] = 255;
      const bv = 128 + ring * 10 + (streak - 0.5) * 10 - pore * 12;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = bv;
      bi.data[i + 3] = 255;
      const rv = 255 * (0.4 + (streak - 0.5) * 0.06 + rub * 0.3);
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rv;
      ri.data[i + 3] = 255;
    }
  }
  gc.putImageData(ci, 0, 0);
  gb.putImageData(bi, 0, 0);
  gr.putImageData(ri, 0, 0);

  // the marks: one list, drawn into all three maps
  const r = mulberry32(num('wear', 24));
  // where a mark lands: mostly round the edges, where hands and the desk get at it
  const spot = (): [number, number] => {
    if (r() < 0.12) return [r() * BW, r() * BD];
    const side = Math.floor(r() * 4),
      d = Math.pow(r(), 1.3) * 24;
    return side === 0 ? [d, r() * BD] : side === 1 ? [BW - d, r() * BD] : side === 2 ? [r() * BW, BD - d] : [r() * BW, d + 6];
  };
  const P = (mm: number) => mm * ppm;
  const stroke = (g: CanvasRenderingContext2D, pts: [number, number][], style: string, width: number) => {
    g.strokeStyle = style;
    g.lineWidth = P(width);
    g.beginPath();
    g.moveTo(P(pts[0][0]), P(pts[0][1]));
    for (let j = 1; j < pts.length; j++) g.lineTo(P(pts[j][0]), P(pts[j][1]));
    g.stroke();
  };
  for (const g of [gc, gb, gr]) g.lineCap = g.lineJoin = 'round';
  const path = (len: number, bend: number): [number, number][] => {
    const [x, y] = spot();
    let a = r() * Math.PI * 2;
    // a lot of scuffs run with the paper, up and down the board
    if (r() < 0.45) a = Math.PI / 2 + (r() - 0.5) * 0.5;
    const pts: [number, number][] = [[x, y]];
    const n = 6;
    for (let j = 1; j <= n; j++) {
      a += (r() - 0.5) * bend;
      const [px, py] = pts[j - 1];
      pts.push([px + (Math.cos(a) * len) / n, py + (Math.sin(a) * len) / n]);
    }
    return pts;
  };
  // hairlines in the lacquer: pale where the finish is scuffed white, a few dark with dirt
  const hair = num('scratches', 420);
  for (let j = 0; j < hair; j++) {
    const pts = path(2 + Math.pow(r(), 2) * 38, 0.25);
    // seen from arm's length a scuff reads a pixel or so wide: thinner and it's gone
    const wdt = 0.16 + r() * 0.22;
    const pale = r() < 0.8;
    const a = 0.12 + r() * 0.26;
    stroke(gc, pts, pale ? `rgb(250 240 222 / ${a})` : `rgb(110 80 50 / ${a * 0.6})`, wdt);
    stroke(gb, pts, `rgb(96 96 96 / ${0.5 + r() * 0.4})`, wdt);
    stroke(gr, pts, `rgb(200 200 200 / ${0.6 * a + 0.3})`, wdt * 1.6);
  }
  // a few deeper gouges: a dark cut with the bruised wood pale round it
  for (let j = 0; j < num('gouges', 7); j++) {
    const pts = path(6 + r() * 22, 0.5);
    const wdt = 0.3 + r() * 0.35;
    stroke(gc, pts, 'rgb(250 236 212 / 0.35)', wdt * 2.4);
    stroke(gc, pts, 'rgb(120 86 52 / 0.55)', wdt * 0.6);
    stroke(gb, pts, 'rgb(40 40 40 / 0.9)', wdt);
    stroke(gr, pts, 'rgb(215 215 215 / 0.9)', wdt * 2.4);
  }
  // dents and dings: dropped, knocked, a pen pressed through the sheet
  for (let j = 0; j < num('dents', 34); j++) {
    const [x, y] = spot();
    const rad = 0.2 + Math.pow(r(), 2.5) * 0.9,
      sq = 0.5 + r() * 0.5,
      rot = r() * Math.PI;
    const blob = (g: CanvasRenderingContext2D, style: string, grow: number) => {
      g.fillStyle = style;
      g.beginPath();
      g.ellipse(P(x), P(y), P(rad * grow), P(rad * sq * grow), rot, 0, Math.PI * 2);
      g.fill();
    };
    blob(gc, `rgb(140 100 60 / ${0.04 + r() * 0.08})`, 1);
    blob(gb, 'rgb(70 70 70 / 0.8)', 1);
    blob(gr, 'rgb(190 190 190 / 0.7)', 1.3);
  }
  // grime where thumbs hold it, at the sides halfway down, and a little along the bottom
  for (const [cx, cy, rx] of [
    [4, BD * 0.56, 26],
    [BW - 4, BD * 0.6, 22],
    [BW * 0.5, BD - 3, 60],
  ]) {
    const g2 = gc.createRadialGradient(P(cx), P(cy), 0, P(cx), P(cy), P(rx));
    g2.addColorStop(0, 'rgb(96 70 46 / 0.13)');
    g2.addColorStop(1, 'rgb(96 70 46 / 0)');
    gc.fillStyle = g2;
    gc.fillRect(0, 0, w, h);
  }
  return { col, bmp, rgh };
}

/** bond paper's own colour, no light: a faint cloud in the sheet's formation, fibres running
 *  mostly down the sheet, a fine tooth and a few specks. The light comes from the shading pass. */
function paperCanvas(ppm: number, seed: number) {
  const w = Math.round(PW * ppm),
    h = Math.round(PD * ppm);
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  for (let py = 0; py < h; py++) {
    const y = py / ppm;
    for (let qx = 0; qx < w; qx++) {
      const x = qx / ppm;
      const cloud = fbm(x * 0.09, y * 0.07, seed, 4);
      const tooth = hash(qx, py, seed + 1);
      const k = 0.985 + (cloud - 0.5) * 0.035 + (tooth - 0.5) * 0.022;
      const i = (py * w + qx) * 4;
      // bond paper's brighteners: a cool white, so it stays white under the warm key
      img.data[i] = Math.min(255, num('pr', 236) * k);
      img.data[i + 1] = Math.min(255, num('pg', 242) * k);
      img.data[i + 2] = Math.min(255, num('pb', 250) * k);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const r = mulberry32(seed + 2);
  g.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = r() * w,
      y = r() * h,
      l = (0.6 + r() * 2.4) * ppm,
      a = Math.PI / 2 + (r() - 0.5) * 1.1;
    g.strokeStyle = r() < 0.55 ? `rgb(255 255 252 / ${0.1 + r() * 0.15})` : `rgb(150 148 140 / ${0.05 + r() * 0.08})`;
    g.lineWidth = (0.04 + r() * 0.07) * ppm;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (r() - 0.5) * l * 0.5, y + l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgb(${90 + r() * 60} ${85 + r() * 50} ${70 + r() * 40} / ${0.25 + r() * 0.35})`;
    g.beginPath();
    g.arc(r() * w, r() * h, (0.05 + r() * 0.12) * ppm, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

/** how far a clipped sheet lifts off the board, mm: pressed flat under the clip, a slow cockle
 *  below it, the free bottom left corner lifting a little (the right one is rolled, sheetGeo) */
function lift(u: number, v: number, k: number, seed: number) {
  const sm = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const press = sm(0.04, 0.2, v);
  const wave = num('cockle', 1.1) * (0.6 * Math.sin(v * 6.5 + u * 1.7 + seed) + 0.4 * Math.sin(u * 5.2 - v * 2.3 + 1 + seed));
  const bl = 4 * sm(0.74, 1, v) ** 2 * sm(0.55, 0, u) ** 2;
  const right = 0.9 * sm(0.82, 1, u) * press;
  return k * (press * (0.9 + 0.8 * wave) + bl + right);
}
/** a sheet: lifted as above, its bottom right corner rolled up off a line `l` mm in from the
 *  corner, round a radius `r`: thumbed so often it stays that way */
function sheetGeo(k: number, seed: number, l: number, r: number) {
  const geo = new THREE.PlaneGeometry(PW, PD, 216, 354);
  geo.rotateX(-Math.PI / 2); // flat, its top edge toward -z
  const pos = geo.attributes.position;
  const n = Math.SQRT1_2; // the roll's direction, toward the corner (+x, +z)
  const ax = PW / 2,
    az = PD / 2 - l;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const u = x / PW + 0.5,
      v = z / PD + 0.5;
    let y = lift(u, v, k, seed);
    const d = (x - ax) * n + (z - az) * n;
    if (d > 0) {
      const t = d / r;
      const back = d - r * Math.sin(t); // how much nearer the line it ends up
      pos.setX(i, x - back * n);
      pos.setZ(i, z - back * n);
      y += r * (1 - Math.cos(t));
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------- the scene ----------

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = num('exp', 1.5);

const scene = new THREE.Scene();

// the board: a rounded slab of birch plywood, its face lacquered and worn, its cut edge darker
const board = new THREE.Group();
scene.add(board);
{
  const s = new THREE.Shape();
  const x0 = -BW / 2,
    x1 = BW / 2,
    z0 = -BD / 2,
    z1 = BD / 2;
  s.moveTo(x0 + BR, z0);
  s.lineTo(x1 - BR, z0);
  s.quadraticCurveTo(x1, z0, x1, z0 + BR);
  s.lineTo(x1, z1 - BR);
  s.quadraticCurveTo(x1, z1, x1 - BR, z1);
  s.lineTo(x0 + BR, z1);
  s.quadraticCurveTo(x0, z1, x0, z1 - BR);
  s.lineTo(x0, z0 + BR);
  s.quadraticCurveTo(x0, z0, x0 + BR, z0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: BT,
    bevelEnabled: true,
    bevelThickness: 0.6,
    bevelSize: 0.6,
    bevelSegments: 3,
    curveSegments: 16,
  });
  // the shape is drawn in x/z; lay it flat, face up
  geo.rotateX(Math.PI / 2);
  geo.translate(0, BT + 0.6, 0);
  const maps = boardMaps(num('ppm', 5));
  const lay = (t: THREE.Texture) => {
    t.repeat.set(1 / BW, -1 / BD);
    t.offset.set(0.5, 0.5);
    return t;
  };
  const m = new THREE.Mesh(geo, [
    new THREE.MeshStandardMaterial({
      map: lay(tex(maps.col, true)),
      bumpMap: lay(tex(maps.bmp, false)),
      bumpScale: num('dent', 1.2),
      roughnessMap: lay(tex(maps.rgh, false)),
      roughness: 1,
      metalness: 0,
    }),
    // the cut edge: the plies, pale wood a shade darker than the face
    new THREE.MeshStandardMaterial({ color: '#b58f62', roughness: 0.85 }),
  ]);
  m.castShadow = m.receiveShadow = true;
  board.add(m);
}
const TOP = BT + 1.2; // the board's face

// soft contact shadow under the board
{
  const m = 40,
    ppm = 1;
  const c = canvas((BW + 2 * m) * ppm, (BD + 2 * m) * ppm);
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.filter = `blur(${5 * ppm}px)`;
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect((m - 2) * ppm, (m - 2) * ppm, (BW + 4) * ppm, (BD + 4) * ppm, BR * ppm);
  g.fill();
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(BW + 2 * m, BD + 2 * m),
    new THREE.MeshBasicMaterial({
      color: '#000',
      alphaMap: tex(c, false),
      transparent: true,
      opacity: num('ao', 0.4),
      depthWrite: false,
    }),
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.02;
  board.add(ao);
}

// the clip: a stamped steel base riveted to the board, a rolled hinge, a jaw pressing the
// paper down and a lever folded back over the base
const clip = new THREE.Group();
scene.add(clip);
{
  // steel sees its own room: a cool softbox straight overhead and a strip toward the camera,
  // so the plates read as bright metal from above and the hinge and lip catch a highlight
  const steelEnv = (() => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), new THREE.MeshBasicMaterial({ color: '#2a2d31', side: THREE.BackSide })));
    const panel = (w: number, h: number, x: number, y: number, z: number, k: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#f1f4f8').multiplyScalar(k), side: THREE.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    panel(60, 40, 0, 48, 0, num('over', 0.5)); // overhead
    panel(80, 6, 0, 30, 34, 2.4); // a strip low toward the bottom: the hinge's and lip's line
    panel(30, 30, -40, 36, -30, 1.4); // the key's side
    const t = pmrem.fromScene(s, 0.02).texture;
    pmrem.dispose();
    return t;
  })();
  // brushed: fine streaks across the width break the plates' reflection up
  const brushed = (() => {
    const c = canvas(512, 512);
    const g = c.getContext('2d')!;
    const r = mulberry32(51);
    g.fillStyle = 'rgb(110 110 110)';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1400; i++) {
      const v = 70 + r() * 110;
      g.fillStyle = `rgb(${v} ${v} ${v} / 0.5)`;
      g.fillRect(r() * 512 - 200, r() * 512, 80 + r() * 400, 0.6 + r() * 1.2);
    }
    const t = tex(c, false);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.01, 0.03);
    return t;
  })();
  const steel = new THREE.MeshStandardMaterial({
    roughnessMap: brushed,
    color: '#dfe2e6',
    metalness: num('metal', 0.9),
    roughness: 0.75,
    envMap: steelEnv,
    envMapIntensity: num('steelenv', 1.1),
  });
  const dark = new THREE.MeshStandardMaterial({ color: '#c3c8ce', metalness: 0.9, roughness: 0.3, envMap: steelEnv });
  const add = (mesh: THREE.Mesh) => {
    mesh.castShadow = mesh.receiveShadow = true;
    clip.add(mesh);
    return mesh;
  };
  const z = PTOP + 6; // the hinge line, just inside the paper's top edge
  // base plate, riveted
  const base = add(new THREE.Mesh(new RoundedBoxGeometry(CLIP_W, 1.4, 26, 2, 0.6), steel));
  base.position.set(0, TOP + 0.7, z - 12);
  for (const x of [-CLIP_W / 2 + 14, CLIP_W / 2 - 14]) {
    const rivet = add(new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark));
    rivet.scale.y = 0.45;
    rivet.position.set(x, TOP + 1.4, z - 16);
  }
  // the rolled hinge across the width
  const hinge = add(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, CLIP_W - 10, 28), steel));
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, TOP + 3.6, z);
  // the jaw: a plate bent down onto the paper, its lip turned up
  const jawW = CLIP_W - 22;
  const jaw = add(new THREE.Mesh(new RoundedBoxGeometry(jawW, 1.2, 18, 2, 0.5), steel));
  jaw.rotation.x = deg(-8);
  jaw.position.set(0, TOP + 2.2, z + 10);
  const lip = add(new THREE.Mesh(new RoundedBoxGeometry(jawW, 1.2, 5, 2, 0.5), steel));
  lip.rotation.x = deg(22);
  lip.position.set(0, TOP + 1.5, z + 20);
  // the lever: folded back over the base, a slot punched through for a hook
  const leverShape = new THREE.Shape();
  const lw = 74,
    ld = 30;
  leverShape.moveTo(-lw / 2, 0);
  leverShape.lineTo(lw / 2, 0);
  leverShape.lineTo(lw / 2 - 8, ld);
  leverShape.quadraticCurveTo(0, ld + 6, -lw / 2 + 8, ld);
  leverShape.closePath();
  const slot = new THREE.Path();
  slot.absellipse(0, ld - 9, 14, 4, 0, Math.PI * 2, false, 0);
  leverShape.holes.push(slot);
  const leverGeo = new THREE.ExtrudeGeometry(leverShape, {
    depth: 1.2,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.4,
    bevelSegments: 2,
    curveSegments: 20,
  });
  // drawn in x/y with y running back from the hinge: lay it down, toward the board's top
  leverGeo.rotateX(Math.PI / 2);
  const lever = add(new THREE.Mesh(leverGeo, steel));
  lever.rotation.y = Math.PI; // pointing back over the base
  const lh = new THREE.Group();
  lh.add(lever);
  lh.rotation.x = deg(9); // its back end lifted off the base
  lh.position.set(0, TOP + 6.6, z - 1);
  clip.add(lh);
}

// contact shadow where the jaw's lip meets the paper
{
  const c = canvas(256, 64);
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 64);
  g.filter = 'blur(6px)';
  g.fillStyle = '#fff';
  g.fillRect(18, 22, 220, 14);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(CLIP_W - 10, 24),
    new THREE.MeshBasicMaterial({
      color: '#000',
      alphaMap: tex(c, false),
      transparent: true,
      opacity: num('lipao', 0.35),
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, TOP + 0.05, PTOP + 6 + 22);
  clip.add(m);
}

// the mat takes the board's shadow; the paper (at the board's face) takes the clip's
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(3000, 3000),
  new THREE.ShadowMaterial({ opacity: num('shadow', 0.5) }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const paperCatch = new THREE.Mesh(
  new THREE.PlaneGeometry(BW, BD),
  new THREE.ShadowMaterial({ opacity: num('clipshadow', 0.42) }),
);
paperCatch.rotation.x = -Math.PI / 2;
paperCatch.position.y = TOP + 0.02;
paperCatch.receiveShadow = true;
scene.add(paperCatch);

// the sheets. The top one is the page's own (live HTML): it's rendered alone, in white, for
// its light (multiplied over the page's sheet) and alone again for the shadow it casts. Two
// more lie under it, a little askew, baked into the board's layer.
const PPPM = num('pppm', 3.6);
const paperTex = paperCanvas(PPPM, 31);
const PZ = PTOP + PD / 2;
for (const [k, seed, dx, dz, rot, y, l, r] of [
  // pressed under the top one, they lift and roll less
  [0.35, 5, 1.6, 2.2, 0.32, 0.15, 22, 30],
  [0.25, 9, -1.1, 3.4, -0.45, 0.02, 14, 40],
] as const) {
  const m = new THREE.Mesh(
    sheetGeo(k, seed, l, r),
    // a touch over white: the tone map's shoulder would grey the paper next to the page's sheet
    new THREE.MeshStandardMaterial({ map: tex(paperCanvas(2, 40 + seed), true), roughness: 0.92, color: new THREE.Color().setScalar(num('under', 1.2)) }),
  );
  m.position.set(dx, TOP + y, PZ + dz);
  m.rotation.y = deg(rot);
  m.castShadow = m.receiveShadow = true;
  board.add(m);
}
const topSheet = new THREE.Mesh(
  sheetGeo(1, 0, num('roll', 34), num('rollr', 14)),
  new THREE.MeshStandardMaterial({
    map: tex(paperTex, true),
    color: new THREE.Color().setScalar(num('under', 1.2)),
    roughness: 0.9,
    bumpMap: tex(paperTex, false),
    bumpScale: num('tooth', 0.6),
    side: THREE.DoubleSide, // the rolled corner shows its back
  }),
);
topSheet.position.set(0, TOP + 0.4, PZ);
topSheet.castShadow = topSheet.receiveShadow = true;
scene.add(topSheet);
const sheetCatch = new THREE.Mesh(
  new THREE.PlaneGeometry(BW + 40, BD + 40),
  new THREE.ShadowMaterial({ opacity: num('sheetshadow', 0.22) }),
);
sheetCatch.rotation.x = -Math.PI / 2;
sheetCatch.position.y = TOP + 0.05;
sheetCatch.receiveShadow = true;
scene.add(sheetCatch);
const BLEED = 8; // mm round the sheet for its shadow

// the hero's light: the same soft studio and the key from the top left (src/three/paper/sheet.ts)
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.add(
    new THREE.Mesh(
      new THREE.BoxGeometry(100, 100, 100),
      new THREE.MeshBasicMaterial({ color: '#1a1c1d', side: THREE.BackSide }),
    ),
  );
  const panel = (w: number, h: number, x: number, y: number, z: number, k: number, color: string) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(70, 70, -20, 48, -20, 1.6, '#fff6ea');
  panel(40, 20, 40, 30, 30, 0.6, '#e6eeff');
  scene.environment = pmrem.fromScene(s, 0.04).texture;
  scene.environmentIntensity = num('env', 0.8);
  pmrem.dispose();
}
const key = new THREE.DirectionalLight('#fff3e2', num('key', 2.1));
key.position.set(num('kx', -900), num('ky', 820), num('kz', -520));
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
Object.assign(key.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400, near: 100, far: 3000 });
key.shadow.camera.updateProjectionMatrix();
key.shadow.radius = num('soft', 8);
key.shadow.blurSamples = 25;
key.shadow.bias = -0.0004;
scene.add(key);

// camera: straight down, long lens, framed on the board
const bw = BW + 2 * MARGIN,
  bd = BD + 2 * MARGIN;
const aspect = bw / bd;
const camera = new THREE.PerspectiveCamera(10, aspect, 100, 20000);
camera.position.set(0, bd / 2 / Math.tan(deg(5)), 0);
camera.up.set(0, 0, -1);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

const toImg = (x: number, y: number, z: number) => {
  const q = new THREE.Vector3(x, y, z).project(camera);
  return { x: (q.x + 1) / 2, y: (1 - q.y) / 2 };
};
const rect = (x0: number, z0: number, x1: number, z1: number, y: number) => {
  const a = toImg(x0, y, z0),
    b = toImg(x1, y, z1);
  const r = (n: number) => +n.toFixed(5);
  return { x: r(a.x), y: r(a.y), w: r(b.x - a.x), h: r(b.y - a.y) };
};
const meta = {
  aspect: +aspect.toFixed(5),
  board: rect(-BW / 2, -BD / 2, BW / 2, BD / 2, TOP),
  paper: rect(-PW / 2, PTOP, PW / 2, PTOP + PD, TOP),
  // the sheet's shadow image runs this far past the sheet, as parts of the sheet
  bleed: { x: +(BLEED / PW).toFixed(5), y: +(BLEED / PD).toFixed(5) },
  // the clip's lever runs past the board's top edge: the top of the whole thing, for layout
  clipTop: +Math.min(...(() => {
    clip.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(clip);
    return [toImg(0, b.max.y, b.min.z).y, toImg(0, 0, b.min.z).y];
  })()).toFixed(5),
};

// ---------- view and export ----------
const RW = num('rw', 2000),
  RH = Math.round(RW / aspect);
renderer.setSize(RW, RH, false);
const out = document.getElementById('out') as HTMLCanvasElement;
out.width = RW;
out.height = RH;
const octx = out.getContext('2d')!;
type Layer = 'board' | 'clip' | 'sheet';
function render(layer: Layer) {
  board.visible = floor.visible = layer === 'board';
  clip.visible = paperCatch.visible = layer === 'clip';
  topSheet.visible = sheetCatch.visible = layer === 'sheet';
  renderer.render(scene, camera);
}
/** a piece of the last render, by a rect in image parts grown by (bx, by) of its own size */
function crop(r: { x: number; y: number; w: number; h: number }, bx = 0, by = 0) {
  const x = (r.x - r.w * bx) * RW,
    y = (r.y - r.h * by) * RH,
    w = r.w * (1 + 2 * bx) * RW,
    h = r.h * (1 + 2 * by) * RH;
  const c = canvas(Math.round(w), Math.round(h));
  c.getContext('2d')!.drawImage(renderer.domElement, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}
function show() {
  octx.clearRect(0, 0, RW, RH);
  if (params.has('bg')) {
    octx.fillStyle = '#2f6a50'; // about the mat, for judging the shadows
    octx.fillRect(0, 0, RW, RH);
  }
  render('board');
  octx.drawImage(renderer.domElement, 0, 0);
  // the page's sheet, for the preview only
  render('sheet');
  octx.drawImage(renderer.domElement, 0, 0);
  render('clip');
  octx.drawImage(renderer.domElement, 0, 0);
  if (params.has('guides')) {
    octx.strokeStyle = 'rgba(255,220,120,.8)';
    octx.lineWidth = 2;
    for (const r of [meta.board, meta.paper]) octx.strokeRect(r.x * RW, r.y * RH, r.w * RW, r.h * RH);
  }
}
show();

const scaled = (src: HTMLCanvasElement, w: number) => {
  const c = canvas(w, Math.round((w * src.height) / src.width));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
};
const blob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((r) => c.toBlob((b) => r(b!), type, q));
async function save(name: string, body: Blob | string) {
  return (await fetch(`/__save?name=${name}`, { method: 'POST', body })).text();
}
async function exportAll() {
  const OWD = num('ow', 1000),
    Q = num('q', 0.92); // high enough to keep the scratches and the grain
  const log: string[] = [];
  for (const layer of ['board', 'clip'] as Layer[]) {
    render(layer);
    const name = layer === 'board' ? 'clipboard.webp' : 'clipboard-clip.webp';
    log.push(await save(name, await blob(scaled(renderer.domElement, OWD), 'image/webp', Q)));
  }
  // the top sheet, rendered, and the shadow it casts round it: the page's sheet
  render('sheet');
  const SW = Math.round(OWD * meta.paper.w * (1 + 2 * meta.bleed.x));
  const sheet = crop(meta.paper, meta.bleed.x, meta.bleed.y);
  log.push(await save('clipboard-paper.webp', await blob(scaled(sheet, SW), 'image/webp', num('pq', 0.9))));
  log.push(await save('explore-clipboard.json', JSON.stringify(meta, null, 2)));
  show();
  console.log(log);
  return log;
}
document.getElementById('save')!.onclick = () => exportAll();
Object.assign(window, { exportAll, meta, __ready: true });
