// Looking at one part model: the preferred side of each file (on the component points'
// table it lies with that side up) and the corners of a model's bounds once turned.
import * as THREE from 'three';
import { sizeOf } from './catalog';

type Vec3 = [number, number, number];

// Preferred view direction (from the model toward the camera), by file, in the file's own
// coordinates. Assembly parts keep their place in the case: the CPU, the M.2 SSD and the
// ATX board stand vertically and face +X (the open side of the case). Parts that lie flat
// are seen more from above.
const VIEW: Record<string, Vec3> = {
  'cpu.glb': [1, 0.45, 0.5],
  'ssd.glb': [1, 0.45, 0.5],
  'motherboard.glb': [1, 0.3, 0.45],
  'cpu-mobile.glb': [0.35, 1, 0.55],
  'cpu-server.glb': [0.35, 1, 0.55],
  'gpu-integrated.glb': [0.35, 1, 0.55],
  'motherboard-micro-atx.glb': [0.45, 1, 0.7],
  'motherboard-mini-itx.glb': [0.45, 1, 0.7],
  // From the other end, so the label reads the right way up.
  'ssd-sata.glb': [-0.75, 0.45, -1],
  // Lies flat, fans down, long along Z: seen from the shroud side (+X) and below, so the
  // fans show and the length runs across the view.
  'gpu.glb': [0.85, -0.6, 0.3],
  // The screen faces -Z.
  'monitor-ips.glb': [0.55, 0.2, -1],
  // The cooler's fan sits on the front (-Z) of the fin stack.
  'cooler.glb': [0.7, 0.35, -1],
  // The label is on the open side (+X).
  'psu.glb': [1, 0.45, 0.5],
  // The front (-Z) and the open side (+X).
  'pc-case.glb': [0.8, 0.35, -1],
};
const DEFAULT_VIEW: Vec3 = [0.75, 0.45, 1];

export function viewDirection(file: string): THREE.Vector3 {
  return new THREE.Vector3(...(VIEW[file] ?? DEFAULT_VIEW)).normalize();
}

/** The 8 corners of the bounds, relative to their center, turned by `q`. */
export function boxCorners(bounds: [Vec3, Vec3], q: THREE.Quaternion): THREE.Vector3[] {
  const [hx, hy, hz] = sizeOf(bounds).map((v) => v / 2);
  const out: THREE.Vector3[] = [];
  for (const x of [-hx, hx])
    for (const y of [-hy, hy])
      for (const z of [-hz, hz]) out.push(new THREE.Vector3(x, y, z).applyQuaternion(q));
  return out;
}
