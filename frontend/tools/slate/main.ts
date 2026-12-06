import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import '@fontsource/architects-daughter';
import { fbm, hash, mulberry32 } from '../../src/three/paper/sheet';

/**
 * Slate lab: renders landing window 2's school slate lying on the mat, lit like the hero's
 * sheet, and bakes it:
 *   - public/hero/slate.webp: the still the page shows (nothing on it moves)
 *   - src/points/about-slate.json: image aspect, the board's rect and its writing area
 * The slate is wiped, not clean: eraser haze, ghosts of old lessons, chalk dust; a worn pine
 * frame; a white chalk stick, a coral stub and a felt eraser lying on it; beside it on the mat,
 * the hero's blueprints, rolled and half unrolled, and its red pencil. See README.md.
 */

const params = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(params.get(k) ?? d);
const deg = (d: number) => (d * Math.PI) / 180;

// mm. World: x right, y up, z toward the bottom of the screen (the camera looks straight down)
const OW = 1060,
  OD = 640; // outside of the frame
const FW = 21,
  FH = 16; // frame: width of a rail, its height
const SY = 9; // the slate's face, below the top of the frame
const IW = OW - 2 * FW,
  ID = OD - 2 * FW; // the slate's face
const PAD = 30; // writing area, in from the frame
const MARGIN = 46; // room round the board for its shadow
const TILT = num('tilt', 0.9);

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

// ---------- the slate's face ----------

/** ghosts of old lessons: written, then mostly wiped off */
function ghosts(w: number, h: number, ppm: number) {
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const r = mulberry32(5);
  g.fillStyle = g.strokeStyle = '#eef3f1';
  g.lineCap = 'round';
  const write = (s: string, x: number, y: number, size: number, rot: number) => {
    g.save();
    g.translate(x * ppm, y * ppm);
    g.rotate(deg(rot));
    g.font = `${size * ppm}px "Architects Daughter"`;
    g.fillText(s, 0, 0);
    g.restore();
  };
  // only in the bands the live writing leaves empty: right of the title, under the sections
  write('2 + 2 = 4', 440, 78, 40, -2);
  write('1 byte = 8 bits', 400, 540, 36, 1);
  write('x = 12', 700, 566, 32, 3);
  // a half-remembered diagram: a circle and an arrow
  g.lineWidth = 3 * ppm;
  g.beginPath();
  g.arc(640 * ppm, 500 * ppm, 34 * ppm, 0.3, 5.6);
  g.stroke();
  g.beginPath();
  g.moveTo(560 * ppm, 470 * ppm);
  g.quadraticCurveTo(585 * ppm, 450 * ppm, 605 * ppm, 478 * ppm);
  g.stroke();
  // wiped: broad passes of the eraser take most of it away
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 46; i++) {
    g.globalAlpha = 0.35 + r() * 0.5;
    g.lineWidth = (40 + r() * 50) * ppm;
    const y = r() * h,
      x = r() * w;
    g.beginPath();
    g.moveTo(x - 260 * ppm, y + (r() - 0.5) * 40 * ppm);
    g.quadraticCurveTo(x, y + (r() - 0.5) * 80 * ppm, x + 260 * ppm, y + (r() - 0.5) * 40 * ppm);
    g.stroke();
  }
  return c;
}

function slateCanvas(ppm: number) {
  const w = Math.round(IW * ppm),
    h = Math.round(ID * ppm);
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  const px = img.data;
  for (let py = 0; py < h; py++) {
    const y = py / ppm;
    for (let qx = 0; qx < w; qx++) {
      const x = qx / ppm;
      const slow = fbm(x * 0.004, y * 0.004, 11, 3);
      const grain = hash(qx, py, 12);
      const k = 1 + (slow - 0.5) * 0.2 + (grain - 0.5) * 0.07;
      const i = (py * w + qx) * 4;
      px[i] = 50 * k;
      px[i + 1] = 63 * k;
      px[i + 2] = 59 * k;
      px[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const r = mulberry32(9);
  g.lineCap = 'round';

  // eraser haze: the felt's passes, each a band of streaks (its edge drags more chalk), drawn
  // on their own layer and blurred once
  const haze = canvas(w, h);
  {
    const g = haze.getContext('2d')!;
    g.strokeStyle = 'rgb(214 224 220)';
    const pass = (pts: (t: number) => [number, number], width: number, alpha: number) => {
      g.lineCap = 'butt';
      for (let s = 0; s < 7; s++) {
        const off = (s / 6 - 0.5) * width;
        const a = alpha * (s === 0 || s === 6 ? 1.6 : 0.4 + r() * 0.6);
        g.lineWidth = (3 + r() * (width / 4)) * ppm;
        // fades in and out along the pass, so no band has a hard end
        for (let k = 0; k < 40; k++) {
          const [x0, y0] = pts(k / 40),
            [x1, y1] = pts((k + 1) / 40);
          g.globalAlpha = a * Math.pow(Math.sin((Math.PI * (k + 0.5)) / 40), 1.4);
          g.beginPath();
          g.moveTo(x0 * ppm, (y0 + off) * ppm);
          g.lineTo(x1 * ppm, (y1 + off) * ppm);
          g.stroke();
        }
      }
    };
    for (let i = 0; i < 9; i++) {
      const cx = r() * IW,
        cy = r() * ID,
        rad = 80 + r() * 160,
        a0 = r() * 6.3,
        sweep = 1.5 + r() * 2.5;
      pass(
        (t) => [cx + Math.cos(a0 + sweep * t) * rad, cy + Math.sin(a0 + sweep * t) * rad * 0.8],
        50,
        0.016 + r() * 0.014,
      );
    }
    for (let i = 0; i < 16; i++) {
      const y = r() * ID,
        x = r() * IW,
        len = 220 + r() * 380,
        tilt = (r() - 0.5) * 50;
      pass((t) => [x + (t - 0.5) * len, y + (t - 0.5) * tilt], 50, 0.014 + r() * 0.016);
    }
  }
  g.filter = `blur(${3 * ppm}px)`;
  g.drawImage(haze, 0, 0);
  g.filter = 'none';
  // a smudge where a hand rested
  for (let i = 0; i < 5; i++) {
    const cx = r() * IW * ppm,
      cy = r() * ID * ppm,
      rad = (40 + r() * 50) * ppm;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gr.addColorStop(0, 'rgb(210 220 216 / 0.07)');
    gr.addColorStop(1, 'rgb(210 220 216 / 0)');
    g.globalAlpha = 1;
    g.fillStyle = gr;
    g.fillRect(cx - rad, cy - rad, 2 * rad, 2 * rad);
  }

  // chalk built up along the frame, where the eraser doesn't reach
  {
    const band = 16 * ppm;
    for (let i = 0; i < 4; i++) {
      const horiz = i < 2, far = i % 2 === 1;
      const len = horiz ? w : h;
      for (let k = 0; k < len; k += 6 * ppm) {
        const depth = band * (0.4 + fbm(k * 0.01, i * 7, 61, 2) * 0.9);
        const x = horiz ? k : far ? w - depth : 0, y = horiz ? (far ? h - depth : 0) : k;
        const gr = horiz ? g.createLinearGradient(0, far ? h : 0, 0, far ? h - depth : depth) : g.createLinearGradient(far ? w : 0, 0, far ? w - depth : depth, 0);
        gr.addColorStop(0, 'rgb(214 224 220 / 0.11)');
        gr.addColorStop(1, 'rgb(214 224 220 / 0)');
        g.fillStyle = gr;
        g.fillRect(x, y, horiz ? 6 * ppm : depth, horiz ? depth : 6 * ppm);
      }
    }
  }
  // chips in the slate, and a scratch
  for (let i = 0; i < 4; i++) {
    const edge = r() < 0.5, x = edge ? r() * w : (r() < 0.5 ? 2 : w - 8 * ppm), y = edge ? (r() < 0.5 ? 2 : h - 6 * ppm) : r() * h;
    g.fillStyle = 'rgb(120 132 128 / 0.55)';
    g.beginPath();
    g.ellipse(x, y, (2 + r() * 4) * ppm, (1.2 + r() * 2.5) * ppm, r() * 3, 0, 6.3);
    g.fill();
  }
  g.strokeStyle = 'rgb(150 162 158 / 0.35)';
  g.lineWidth = 0.5 * ppm;
  g.beginPath();
  g.moveTo(640 * ppm, 470 * ppm);
  g.quadraticCurveTo(700 * ppm, 455 * ppm, 790 * ppm, 462 * ppm);
  g.stroke();

  // the old lessons, faint and soft
  g.filter = `blur(${0.5 * ppm}px)`;
  g.globalAlpha = num('ghost', 0.1);
  g.drawImage(ghosts(w, h, ppm), 0, 0);

  // chalk dust: everywhere a little, more along the bottom rail
  g.filter = 'none';
  g.fillStyle = 'rgb(232 238 236)';
  for (let i = 0; i < 9000; i++) {
    const bottom = r() < 0.35;
    const x = r() * w,
      y = bottom ? h - Math.pow(r(), 2.2) * 40 * ppm : r() * h;
    g.globalAlpha = 0.05 + r() * (bottom ? 0.4 : 0.2);
    g.beginPath();
    g.arc(x, y, (0.15 + r() * 0.45) * ppm, 0, 6.3);
    g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

/** the slate's tooth: fine, and a little rougher where chalk has filled it */
function slateBump(ppm: number) {
  const w = Math.round(IW * ppm),
    h = Math.round(ID * ppm);
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = 110 + hash(i % w, Math.floor(i / w), 21) * 40;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---------- the frame ----------

/** a pine rail: grain along its length, worn edges, grime, dents, chalk dust on the inner edge */
function woodCanvas(len: number, wid: number, seed: number, ppm: number, dusty = 0) {
  const w = Math.round(len * ppm),
    h = Math.round(wid * ppm);
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  const px = img.data;
  for (let py = 0; py < h; py++) {
    const y = py / ppm;
    const edge = Math.min(y, wid - y);
    for (let qx = 0; qx < w; qx++) {
      const x = qx / ppm;
      const warp = fbm(x * 0.0035, y * 0.04, seed, 3) * 16;
      const ring = Math.sin((y + warp) * 1.15 + fbm(x * 0.012, y * 0.25, seed + 1, 2) * 2.4);
      const fine = hash(qx >> 1, py, seed + 2);
      let k = 0.86 + 0.07 * ring + 0.05 * (fine - 0.5);
      if (ring > 0.82) k *= 0.86; // late wood, the darker lines
      k *= 0.9 + 0.12 * fbm(x * 0.02, y * 0.08, seed + 3, 2); // grime
      if (edge < 2.6) k *= 1.08 + (2.6 - edge) * 0.03; // worn bare at the edges
      const i = (py * w + qx) * 4;
      px[i] = Math.min(255, 150 * k);
      px[i + 1] = Math.min(255, 114 * k);
      px[i + 2] = Math.min(255, 78 * k);
      px[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const r = mulberry32(seed + 40);
  // scratches across the grain, and dents and dings
  g.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const x = r() * w, y = r() * h, l = (4 + r() * 14) * ppm, a = (r() - 0.5) * 1.2 + Math.PI / 2;
    g.strokeStyle = r() < 0.6 ? `rgb(225 200 165 / ${0.25 + r() * 0.3})` : `rgb(60 38 20 / ${0.25 + r() * 0.3})`;
    g.lineWidth = (0.25 + r() * 0.35) * ppm;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 7; i++) {
    g.fillStyle = `rgb(70 44 22 / ${0.18 + r() * 0.25})`;
    g.beginPath();
    g.ellipse(r() * w, r() * h, (0.8 + r() * 2.2) * ppm, (0.5 + r() * 1.2) * ppm, r() * 3, 0, 6.3);
    g.fill();
  }
  // chalk dust settled along the inner edge (dusty: 1 = top of the canvas, -1 = bottom)
  if (dusty) {
    g.fillStyle = 'rgb(236 240 238)';
    for (let i = 0; i < 2600; i++) {
      const d = Math.pow(r(), 2.5) * 9 * ppm;
      g.globalAlpha = 0.08 + r() * 0.35;
      g.beginPath();
      g.arc(r() * w, dusty > 0 ? d : h - d, (0.2 + r() * 0.5) * ppm, 0, 6.3);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  return c;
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

await document.fonts.load('60px "Architects Daughter"');
const t0 = performance.now();
const PPM = num('ppm', 2.5);
const slateTex = tex(slateCanvas(PPM), true);
const bumpTex = tex(slateBump(PPM), false);
console.log('textures in', Math.round(performance.now() - t0), 'ms');

const scene = new THREE.Scene();
const board = new THREE.Group();
board.rotation.y = deg(TILT);
scene.add(board);

// the slate: a thin plate, its face textured
const face = new THREE.Mesh(
  new THREE.PlaneGeometry(IW, ID),
  new THREE.MeshStandardMaterial({
    map: slateTex,
    bumpMap: bumpTex,
    bumpScale: num('bump', 0.5),
    roughness: 0.86,
  }),
);
face.rotation.x = -Math.PI / 2;
face.position.y = SY;
face.receiveShadow = true;
const plate = new THREE.Mesh(
  new THREE.BoxGeometry(IW + 6, SY - 0.2, ID + 6),
  new THREE.MeshStandardMaterial({ color: '#1d2423', roughness: 0.9 }),
);
plate.position.y = (SY - 0.2) / 2;
plate.castShadow = true;
board.add(face, plate);

// the frame: two long rails over two short ones
const rail = (len: number, seed: number, dusty: number) =>
  new THREE.MeshStandardMaterial({
    map: tex(woodCanvas(len, FW, seed, 3, dusty), true),
    roughness: 0.62,
  });
const rails: [number, number, number, boolean, number][] = [
  // length, x, z, along z, dusty side
  [OW, 0, -OD / 2 + FW / 2, false, -1],
  [OW, 0, OD / 2 - FW / 2, false, 1],
  [ID + 0.6, -OW / 2 + FW / 2, 0, true, 0],
  [ID + 0.6, OW / 2 - FW / 2, 0, true, 0],
];
rails.forEach(([len, x, z, alongZ, dusty], k) => {
  const m = new THREE.Mesh(
    new RoundedBoxGeometry(len, FH, FW, 3, 2.2),
    rail(len, 31 + k * 7, dusty),
  );
  m.position.set(x, FH / 2, z);
  if (alongZ) m.rotation.y = Math.PI / 2;
  m.castShadow = m.receiveShadow = true;
  board.add(m);
});

/** the eraser's felt: grey, chalk worked into it, heavier toward the edges */
function feltCanvas(len: number, wid: number, ppm: number) {
  const w = Math.round(len * ppm),
    h = Math.round(wid * ppm);
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const r = mulberry32(31);
  g.fillStyle = '#80858a';
  g.fillRect(0, 0, w, h);
  // chalk worked in: a soft haze toward the rim, then fine specks
  const rim = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.55);
  rim.addColorStop(0, 'rgba(230,234,232,0.05)');
  rim.addColorStop(1, 'rgba(230,234,232,0.32)');
  g.fillStyle = rim;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const x = r() * w,
      y = r() * h;
    g.fillStyle = `rgba(240,243,241,${0.1 + 0.35 * r()})`;
    g.beginPath();
    g.arc(x, y, (0.15 + r() * 0.45) * ppm, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

// a stick of white chalk on the bottom rail, a coral stub and the felt eraser on the slate
const chalk = (len: number, color: string, x: number, y: number, z: number, rot: number) => {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.4, len, 28, 1),
    new THREE.MeshStandardMaterial({ color, roughness: 1, bumpMap: bumpTex, bumpScale: 2 }),
  );
  m.rotation.z = Math.PI / 2;
  const holder = new THREE.Group();
  holder.add(m);
  holder.position.set(x, y + 5.3, z);
  holder.rotation.y = deg(rot);
  m.castShadow = m.receiveShadow = true;
  board.add(holder);
};
chalk(64, '#f1f3ee', -250, FH, OD / 2 - FW / 2, -4);
chalk(24, '#ef8c74', OW / 2 - FW - 250, SY, OD / 2 - FW - 32, 38);
{
  const eraser = new THREE.Group();
  // a wide felt pad, grey and caked with chalk, under a low wooden back
  const felt = new THREE.Mesh(
    new RoundedBoxGeometry(146, 10, 60, 2, 3),
    new THREE.MeshStandardMaterial({ map: tex(feltCanvas(146, 60, 4), true), roughness: 1 }),
  );
  felt.position.y = 5;
  const top = new THREE.Mesh(
    new RoundedBoxGeometry(122, 10, 40, 3, 4),
    new THREE.MeshStandardMaterial({
      map: tex(woodCanvas(122, 40, 97, 3), true),
      roughness: 0.55,
      color: '#f2dcc4',
    }),
  );
  top.position.y = 10 + 5;
  for (const m of [felt, top]) m.castShadow = m.receiveShadow = true;
  eraser.add(felt, top);
  eraser.position.set(OW / 2 - FW - 112, SY, OD / 2 - FW - 66);
  eraser.rotation.y = deg(-13);
  board.add(eraser);
}

// on the mat, left of the frame: blueprints like the hero's, two rolled and one half unrolled
// sliding under the frame, and the hero's red pencil lying on it
const props = new THREE.Group();
props.position.set(-OW / 2 - num('px', 110), 0, 0);
scene.add(props);
const PRINT = [30, 93, 113]; // the hero sheet's cyanotype blue (src/three/paper/textures.ts)
const BACK = [204, 211, 205]; // and its back

/** a cyanotype print: uneven blue, a faint grid, and some drawing in white lines */
function printCanvas(wmm: number, hmm: number, ppm: number, seed: number) {
  const w = Math.round(wmm * ppm),
    h = Math.round(hmm * ppm);
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = 0.86 + 0.26 * fbm(x / ppm / 120, y / ppm / 120, seed);
      const n = (hash(x, y, seed) - 0.5) * 9;
      const o = (y * w + x) * 4;
      img.data[o] = PRINT[0] * k + n;
      img.data[o + 1] = PRINT[1] * k + n;
      img.data[o + 2] = PRINT[2] * k + n;
      img.data[o + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const r = mulberry32(seed);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(215,238,242,0.16)';
  g.lineWidth = 0.35 * ppm;
  for (let x = 0; x < wmm; x += 10) g.strokeRect(x * ppm, -1, 0, h + 2);
  for (let y = 0; y < hmm; y += 10) g.strokeRect(-1, y * ppm, w + 2, 0);
  // the drawing: boxes, circles and dimension lines, wherever they fall
  g.strokeStyle = 'rgba(232,246,248,0.72)';
  for (let i = 0; i < (wmm * hmm) / 2600; i++) {
    const x = r() * wmm,
      y = r() * hmm,
      s = 12 + r() * 40;
    g.lineWidth = (0.5 + r() * 0.6) * ppm;
    g.beginPath();
    const k = r();
    if (k < 0.4) g.rect(x * ppm, y * ppm, s * ppm, s * (0.4 + r()) * ppm);
    else if (k < 0.65) g.arc(x * ppm, y * ppm, (s / 2) * ppm, 0, Math.PI * 2);
    else {
      g.moveTo(x * ppm, y * ppm);
      g.lineTo((x + s * 1.6) * ppm, y * ppm);
      for (const e of [x, x + s * 1.6]) {
        g.moveTo(e * ppm, (y - 3) * ppm);
        g.lineTo(e * ppm, (y + 3) * ppm);
      }
    }
    g.stroke();
  }
  return c;
}
/** the end of a roll: the sheet's turns, a blue edge and a pale back each time round */
function spiralCanvas(r: number, ppm: number) {
  const s = Math.round(2 * r * ppm);
  const c = canvas(s, s);
  const g = c.getContext('2d')!;
  g.fillStyle = `rgb(${BACK.join(',')})`;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = `rgba(${PRINT.join(',')},0.85)`;
  g.lineWidth = 0.5 * ppm;
  g.beginPath();
  for (let a = 0; a < Math.PI * 2 * 9; a += 0.05) {
    const rr = (r * 0.15 + (r * 0.85 * a) / (Math.PI * 2 * 9)) * ppm;
    g.lineTo(s / 2 + Math.cos(a) * rr, s / 2 + Math.sin(a) * rr);
  }
  g.stroke();
  return c;
}
const paperMat = (c: HTMLCanvasElement) =>
  new THREE.MeshStandardMaterial({ map: tex(c, true), roughness: 0.85, side: THREE.DoubleSide });
const shade = (m: THREE.Mesh) => ((m.castShadow = m.receiveShadow = true), m);

/** a roll lying along z: its outside `outside`, both ends showing the turns; `band` ties it */
function roll(r: number, len: number, outside: HTMLCanvasElement, band = false) {
  const g = new THREE.Group();
  const body = shade(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 64, 1, true), paperMat(outside)));
  g.add(body);
  const end = new THREE.MeshStandardMaterial({ map: tex(spiralCanvas(r, 6), true), roughness: 0.9 });
  for (const y of [-len / 2, len / 2]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(r, 48), end);
    cap.position.y = y;
    cap.rotation.x = y > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(cap);
  }
  if (band) {
    const t = shade(
      new THREE.Mesh(
        new THREE.TorusGeometry(r + 0.4, 0.9, 10, 64),
        new THREE.MeshStandardMaterial({ color: '#b4583f', roughness: 0.6 }),
      ),
    );
    t.rotation.x = Math.PI / 2;
    t.position.y = len * 0.18;
    g.add(t);
  }
  g.rotation.x = Math.PI / 2; // lie down along z
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.y = r;
  return holder;
}

{
  // two rolls up top, the thin one a little over the other's end
  const a = roll(19, 270, printCanvas(2 * Math.PI * 19, 270, 3, 61), true);
  a.position.set(-34, 19, -175);
  a.rotation.y = deg(7);
  const b = roll(14, 210, printCanvas(2 * Math.PI * 14, 210, 3, 67));
  b.position.set(20, 14, -200);
  b.rotation.y = deg(-5);
  props.add(a, b);

  // a sheet half unrolled: flat, face up, the rest still rolled at its outer edge; it runs under the frame
  const SW = 170,
    SL = 250,
    CR = 10;
  const sheet = new THREE.Group();
  const flat = shade(new THREE.Mesh(new THREE.PlaneGeometry(SW, SL), paperMat(printCanvas(SW, SL, 3, 71))));
  flat.rotation.x = -Math.PI / 2;
  flat.position.y = 0.6;
  const curl = roll(CR, SL, printCanvas(2 * Math.PI * CR, SL, 3, 73));
  curl.position.set(-SW / 2, CR + 0.6, 0);
  sheet.add(flat, curl);
  sheet.position.set(50, 0, 140);
  sheet.rotation.y = deg(-8);
  props.add(sheet);

  // the hero's red pencil, lying on the sheet
  const pencil = new THREE.Group();
  const body = shade(
    new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 3.8, 150, 6),
      new THREE.MeshStandardMaterial({ color: '#c4412f', roughness: 0.45 }),
    ),
  );
  const wood = shade(
    new THREE.Mesh(
      new THREE.CylinderGeometry(1, 3.8, 18, 6),
      new THREE.MeshStandardMaterial({ color: '#e3c597', roughness: 0.9 }),
    ),
  );
  wood.position.y = 84;
  const lead = shade(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 1, 4, 12),
      new THREE.MeshStandardMaterial({ color: '#c43a2a', roughness: 0.7 }),
    ),
  );
  lead.position.y = 95;
  pencil.add(body, wood, lead);
  pencil.rotation.z = Math.PI / 2;
  const ph = new THREE.Group();
  ph.add(pencil);
  ph.position.set(30, 0.6 + 3.8, 160);
  ph.rotation.y = deg(-62);
  props.add(ph);
}

// soft contact shadow under the frame
{
  const m = 60,
    ppm = 0.5;
  const c = canvas((OW + 2 * m) * ppm, (OD + 2 * m) * ppm);
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.filter = `blur(${10 * ppm}px)`;
  g.fillStyle = '#fff';
  g.fillRect((m - 4) * ppm, (m - 4) * ppm, (OW + 8) * ppm, (OD + 8) * ppm);
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(OW + 2 * m, OD + 2 * m),
    new THREE.MeshBasicMaterial({
      color: '#000',
      alphaMap: tex(c, false),
      transparent: true,
      opacity: num('ao', 0.32),
      depthWrite: false,
    }),
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.02;
  board.add(ao);
}

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(4000, 4000),
  new THREE.ShadowMaterial({ opacity: num('shadow', 0.5) }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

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
  const panel = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    k: number,
    color: string,
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(k),
        side: THREE.DoubleSide,
      }),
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
Object.assign(key.shadow.camera, {
  left: -900,
  right: 900,
  top: 900,
  bottom: -900,
  near: 100,
  far: 3000,
});
key.shadow.camera.updateProjectionMatrix();
key.shadow.radius = num('soft', 10);
key.shadow.blurSamples = 25;
key.shadow.bias = -0.0004;
scene.add(key);

// camera: straight down, long lens, framed on the board
board.updateMatrixWorld(true);
const box = new THREE.Box3();
for (const x of [-OW / 2, OW / 2])
  for (const z of [-OD / 2, OD / 2])
    for (const y of [0, FH])
      box.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(board.matrixWorld));
props.updateMatrixWorld(true);
box.union(new THREE.Box3().setFromObject(props));
const bw = box.max.x - box.min.x + 2 * MARGIN,
  bd = box.max.z - box.min.z + 2 * MARGIN;
const aspect = bw / bd;
const camera = new THREE.PerspectiveCamera(14, aspect, 100, 20000);
const cx = (box.min.x + box.max.x) / 2,
  cz = (box.min.z + box.max.z) / 2;
camera.position.set(cx, bd / 2 / Math.tan(deg(7)), cz);
camera.up.set(0, 0, -1);
camera.lookAt(cx, 0, cz);
camera.updateMatrixWorld();

const toImg = (x: number, y: number, z: number) => {
  const q = new THREE.Vector3(x, y, z).applyMatrix4(board.matrixWorld).project(camera);
  return { x: (q.x + 1) / 2, y: (1 - q.y) / 2 };
};
const rectOf = (ps: { x: number; y: number }[]) => {
  const xs = ps.map((p) => p.x),
    ys = ps.map((p) => p.y);
  const r = (n: number) => +n.toFixed(5);
  return {
    x: r(Math.min(...xs)),
    y: r(Math.min(...ys)),
    w: r(Math.max(...xs) - Math.min(...xs)),
    h: r(Math.max(...ys) - Math.min(...ys)),
  };
};
const corners = (hw: number, hd: number, y: number) => [
  toImg(-hw, y, -hd),
  toImg(hw, y, -hd),
  toImg(-hw, y, hd),
  toImg(hw, y, hd),
];
const meta = {
  aspect: +aspect.toFixed(5),
  board: rectOf(corners(OW / 2, OD / 2, FH)),
  content: rectOf(corners(IW / 2 - PAD, ID / 2 - PAD, SY)),
  tilt: TILT,
};

// ---------- view and export ----------
const RW = num('rw', 3200),
  RH = Math.round(RW / aspect);
renderer.setSize(RW, RH, false);
const out = document.getElementById('out') as HTMLCanvasElement;
out.width = RW;
out.height = RH;
const octx = out.getContext('2d')!;
function show() {
  renderer.render(scene, camera);
  octx.clearRect(0, 0, RW, RH);
  octx.drawImage(renderer.domElement, 0, 0);
  if (params.has('guides')) {
    octx.strokeStyle = 'rgba(255,220,120,.8)';
    octx.lineWidth = 3;
    for (const r of [meta.board, meta.content])
      octx.strokeRect(r.x * RW, r.y * RH, r.w * RW, r.h * RH);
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
  renderer.render(scene, camera);
  const log = [
    await save(
      'slate.webp',
      await blob(scaled(renderer.domElement, num('ow', 2600)), 'image/webp', num('q', 0.86)),
    ),
    await save('about-slate.json', JSON.stringify(meta, null, 2)),
  ];
  show();
  console.log(log);
  return log;
}
document.getElementById('save')!.onclick = () => exportAll();
Object.assign(window, { exportAll, meta, __ready: true });
