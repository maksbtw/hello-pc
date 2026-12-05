// A small 3D view of one part type (e.g. the desktop CPU) for the component points.
// Loaded lazily by PartPoint, so three.js stays out of the main chunk. Light on purpose:
// renders only on change (frameloop="demand"), DPR up to 1.5×, no shadows; drag rotates.
import { Suspense, useLayoutEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { centerOf, getVariantModels, modelUrl, sizeOf, useCatalog } from './catalog';
import type { VariantModel } from './catalog';
import type { PartName } from '../data/parts';
import StudioLighting from './StudioLighting';

const FOV = 30;

type Vec3 = [number, number, number];

// Starting view direction (from the model toward the camera), by file. Assembly parts keep
// their place in the case: the CPU and the M.2 SSD stand on the vertical motherboard and
// face +X (the open side of the case). Parts that lie flat are seen more from above.
const VIEW: Record<string, Vec3> = {
  'cpu.glb': [1, 0.45, 0.5],
  'ssd.glb': [1, 0.45, 0.5],
  'cpu-mobile.glb': [0.35, 1, 0.55],
  'cpu-server.glb': [0.35, 1, 0.55],
  'gpu-integrated.glb': [0.35, 1, 0.55],
  // Lies flat, fans down, long along Z: seen from the shroud side (+X) and below, so the
  // fans show and the length runs across the view.
  'gpu.glb': [0.85, -0.6, 0.3],
  // Screens face -Z.
  'monitor-ips.glb': [0.55, 0.2, -1],
  'monitor-oled.glb': [0.55, 0.2, -1],
};
const DEFAULT_VIEW: Vec3 = [0.75, 0.45, 1];
// Share of the view the model may fill.
const FILL = 0.86;

function Model({ model }: { model: VariantModel }) {
  const { scene } = useGLTF(modelUrl(model.file));
  // A clone: the same cached scene may also sit in the /app explore scene.
  const object = useMemo(() => scene.clone(true), [scene]);
  const [cx, cy, cz] = centerOf(model.bounds);
  return (
    <group position={[-cx, -cy, -cz]}>
      <primitive object={object} />
    </group>
  );
}

/**
 * Puts the camera on the view direction, just far enough that the model's box fills the
 * canvas (both its width and height, at the canvas's aspect).
 */
function Fit({ model }: { model: VariantModel }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const dir = new THREE.Vector3(...(VIEW[model.file] ?? DEFAULT_VIEW)).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    const up = dir.clone().cross(right);
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * FILL;
    const tanH = tanV * (width / Math.max(height, 1));
    const [sx, sy, sz] = sizeOf(model.bounds).map((v) => v / 2);
    let distance = 0;
    for (const x of [-sx, sx])
      for (const y of [-sy, sy])
        for (const z of [-sz, sz]) {
          const c = new THREE.Vector3(x, y, z);
          const depth = c.dot(dir); // toward the camera
          distance = Math.max(
            distance,
            depth + Math.abs(c.dot(right)) / tanH,
            depth + Math.abs(c.dot(up)) / tanV,
          );
        }
    camera.position.copy(dir.multiplyScalar(distance));
    camera.near = distance / 50;
    camera.far = distance * 10;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, model, width, height, invalidate]);
  return null;
}

function View({ model }: { model: VariantModel }) {
  return (
    <Canvas
      camera={{ fov: FOV }}
      frameloop="demand"
      dpr={[1, 1.5]}
      className="cursor-grab active:cursor-grabbing"
    >
      <StudioLighting />
      <Fit model={model} />
      <Suspense fallback={null}>
        <Model model={model} />
      </Suspense>
      {/* Drag rotates; the wheel stays with the page (scroll = moving between points). */}
      <OrbitControls enablePan={false} enableZoom={false} />
    </Canvas>
  );
}

function Resolved({ part, typeId }: { part: PartName; typeId: string }) {
  const data = useCatalog();
  const model = getVariantModels(data, part).find((m) => m.id === typeId);
  if (!model) return null;
  return <View model={model} />;
}

/** The 3D model of `part`'s type `typeId`, filling its parent. Nothing if it has none. */
export default function PartModelView({ part, typeId }: { part: PartName; typeId: string }) {
  return (
    <Suspense fallback={null}>
      <Resolved part={part} typeId={typeId} />
    </Suspense>
  );
}
