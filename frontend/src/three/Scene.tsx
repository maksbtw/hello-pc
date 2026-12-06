import './loadingSignal';
import { Suspense, useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF, Html } from '@react-three/drei';
import * as THREE from 'three';

import { THEME } from '../theme';

/**
  * A single rotatable model viewer (.glb).
  * Each model is centered on its own geometric center (pivot at the origin)
  * and normalized to a shared size → it rotates round the model's center,
  * and the framing is the same for every step. Rotation only (no zoom/pan).
 */

// The largest dimension we scale each model to (scene units).
const TARGET_SIZE = 2.1;
// Fixed camera position (a 3/4 view from the front and above).
const CAM: [number, number, number] = [2, 1.4, 2.4];

function LoadingScreen() {
  return (
    <Html center>
      <div className="font-mono text-sm text-text-muted">Loading model…</div>
    </Html>
  );
}

function PlaceholderMesh() {
  return (
    <mesh rotation={[0.4, 0.8, 0]}>
      <boxGeometry args={[1.2, 1.2, 1.2]} />
      <meshStandardMaterial color={THEME.accentInk} metalness={0.3} roughness={0.4} />
    </mesh>
  );
}

/** Loads the model, centers it on the origin and normalizes its size. */
function CenteredModel({ url, rotation }: { url: string; rotation: [number, number, number] }) {
  const { scene } = useGLTF(url);

  const obj = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const s = TARGET_SIZE / maxDim;
    // After scaling, the bbox center lands exactly at (0,0,0).
    clone.scale.setScalar(s);
    clone.position.set(-center.x * s, -center.y * s, -center.z * s);
    return clone;
  }, [scene]);

  // rotation on the outer group → rotates round the origin = the model's center.
  return (
    <group rotation={rotation}>
      <primitive object={obj} />
    </group>
  );
}

/** Default view: camera position + look-at point (target). */
export type View = { camera: [number, number, number]; target: [number, number, number] };

/** When the model changes, sets the camera and target to that model's default view. */
function ViewReset({ dep, view }: { dep: string; view?: View }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useThree((s) => s.controls) as
    | { target: THREE.Vector3; update: () => void }
    | null;
  useEffect(() => {
    const cam = view?.camera ?? CAM;
    const tgt = view?.target ?? [0, 0, 0];
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.updateProjectionMatrix();
    if (controls) {
      controls.target.set(tgt[0], tgt[1], tgt[2]);
      controls.update();
    }
    invalidate(); // the canvas renders on demand
  }, [dep, camera, controls, view, invalidate]);
  return null;
}

/** Debug: exposes window.pcView() → current camera position + target + model. */
function DebugView({ modelUrl }: { modelUrl: string }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as { target: THREE.Vector3 } | null;
  useEffect(() => {
    const r = (v: number) => Math.round(v * 1000) / 1000;
    const fn = () => {
      const c = camera.position;
      const t = controls?.target ?? new THREE.Vector3();
      const out = {
        model: modelUrl,
        camera: [r(c.x), r(c.y), r(c.z)] as [number, number, number],
        target: [r(t.x), r(t.y), r(t.z)] as [number, number, number],
      };
      // A readable printout + returns the object (you can copy(pcView())).
      console.log('[pcView]', JSON.stringify(out));
      return out;
    };
    (window as unknown as { pcView: () => unknown }).pcView = fn;
    return () => {
      delete (window as unknown as { pcView?: unknown }).pcView;
    };
  }, [camera, controls, modelUrl]);
  return null;
}

export interface SceneProps {
  /** Path to the .glb in public/models/. Missing → a placeholder shape. */
  modelUrl?: string;
  /** Default model orientation (radians): an optional axis correction. */
  rotation?: [number, number, number];
  /** Default view (camera position + target) for this model. */
  view?: View;
}

export default function Scene({ modelUrl, rotation = [0, 0, 0], view }: SceneProps) {
  return (
    // On demand: a static model needs a frame only when it's rotated or swapped.
    <Canvas
      // Measure the layout box, not the on-screen one: the table's overview scales cells down,
      // and a canvas measured then would stay that small.
      resize={{ offsetSize: true }}
      camera={{ position: view?.camera ?? CAM, fov: 45, near: 0.01 }}
      frameloop="demand"
      dpr={[1, 1.5]}
    >
      {/* Offline lighting (PBR materials without an env map look dark). */}
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 5, 2]} intensity={2.4} />
      <directionalLight position={[-3, 2, -2]} intensity={1.0} color={THEME.lamp} />
      <directionalLight position={[1, 1, 4]} intensity={1.1} />

      <Suspense fallback={<LoadingScreen />}>
        {modelUrl ? (
          <CenteredModel key={modelUrl} url={modelUrl} rotation={rotation} />
        ) : (
          <group rotation={rotation}>
            <PlaceholderMesh />
          </group>
        )}
      </Suspense>

      <ViewReset dep={modelUrl ?? 'placeholder'} view={view} />
      <DebugView modelUrl={modelUrl ?? 'placeholder'} />

      {/* Rotation only: no zoom or panning. */}
      <OrbitControls makeDefault enableZoom={false} enablePan={false} target={view?.target ?? [0, 0, 0]} />
    </Canvas>
  );
}
