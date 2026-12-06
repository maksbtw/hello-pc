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
import { viewDirection } from './stage';

const FOV = 30;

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
    const dir = viewDirection(model.file);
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
