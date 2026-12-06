// Prerenders every point's miniature for the lifted camera (src/workspace/Overview.tsx):
// opens each point in headless Chrome at 1440x900 with `?shot` (only the screen's content: no
// mat, no mess on it, no minimap, a transparent page), waits for it to settle (3D included)
// and saves a half-size WebP with alpha to public/overview/<slug>.webp.
//
// Needs the dev server running (npm run dev) and Google Chrome installed. No dependencies:
// Chrome is driven over its DevTools protocol with Node's own WebSocket.
//
//   npm run overview:shots                          # against http://localhost:5173
//   BASE=http://localhost:5174 npm run overview:shots
//   npm run overview:shots -- /ram /gpu             # only these points

import { spawn } from 'node:child_process';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:5173';
const CHROME =
  process.env.CHROME ??
  {
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  }[process.platform] ??
  'google-chrome';
const W = 1440;
const H = 900;
const SCALE = 0.5;
const SETTLE_MS = 4500; // models load and the first frames of intro animations pass
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/overview');
const PORT = 9333;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = await mkdtemp(path.join(tmpdir(), 'overview-shots-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    `--window-size=${W},${H}`,
    '--hide-scrollbars',
    '--enable-unsafe-swiftshader', // WebGL without a GPU
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find((t) => t.type === 'page');
  } catch {}
}
if (!target) throw new Error(`Chrome didn't start (${CHROME})`);

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

try {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });

  // The points, from the app itself (points.tsx exposes them in dev).
  await send('Page.navigate', { url: `${BASE}/start` });
  await sleep(2500);
  const { result } = await send('Runtime.evaluate', { expression: 'window.__POINT_PATHS__', returnByValue: true });
  const all = result.value;
  if (!Array.isArray(all)) throw new Error(`No point list at ${BASE} (is the dev server running?)`);
  const only = process.argv.slice(2);
  const paths = only.length ? all.filter((p) => only.includes(p)) : all;

  await mkdir(OUT, { recursive: true });
  for (const p of paths) {
    await send('Page.navigate', { url: `${BASE}${p}?shot` });
    await sleep(SETTLE_MS);
    const { data } = await send('Page.captureScreenshot', {
      format: 'webp',
      quality: 72,
      clip: { x: 0, y: 0, width: W, height: H, scale: SCALE },
    });
    const file = path.join(OUT, `${p.replace(/^\//, '')}.webp`);
    await writeFile(file, Buffer.from(data, 'base64'));
    console.log(`${p} → public/overview/${path.basename(file)} (${Math.round((data.length * 0.75) / 1024)} KB)`);
  }
} finally {
  ws.close();
  chrome.kill();
}
