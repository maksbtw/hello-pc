// The types of one part lying on the table (the component points). Point at a part and it
// lifts toward you; drag it to turn it; move away and it settles back down. One canvas for
// the whole row, one fixed light with real shadows (as on /app). Loaded lazily by
// PartPoint, so three.js stays out of the main chunk; renders only on change.
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { centerOf, getVariantModels, modelUrl, sizeOf, useCatalog } from './catalog';
import type { VariantModel } from './catalog';
import type { PartName } from '../data/parts';
import StudioLighting from './StudioLighting';
import { boxCorners, viewDirection } from './stage';

// World: the table is the plane y = 0; screen top = world -Z, screen right = world +X.
// Every slot is 1 wide, side by side along X and centered on the origin.
const FOV = 30;
// The camera leans toward the viewer, so the parts read as lying on the mat.
const TILT = THREE.MathUtils.degToRad(18);
const TO_CAMERA = new THREE.Vector3(0, Math.cos(TILT), Math.sin(TILT));
const SCREEN_UP = new THREE.Vector3(0, 0, -1);
const Y = new THREE.Vector3(0, 1, 0);
// The light: screen top-left, high above (the same corner as on /app).
const LIGHT_POSITION: [number, number, number] = [-1.4, 3.2, -1.2];
// Largest footprint and largest size of a part in a slot.
const MAX_FOOTPRINT = 0.78;
const MAX_DIAMETER = 0.9;
// The smallest footprint a part may have (smaller ones are scaled up to it).
const MIN_FOOTPRINT = 0.4;
// How far a pointed-at part rises, and how far above the table it stays while turned.
const LIFT = 0.22;
const CLEARANCE = 0.03;
// Turning: radians per pixel dragged.
const TURN_PER_PX = 0.012;

const NO_RAYCAST = () => {};

function approach(current: number, target: number, lambda: number, delta: number, eps: number) {
  const next = THREE.MathUtils.damp(current, target, lambda, delta);
  return Math.abs(next - target) < eps ? target : next;
}

/**
 * How a model lies on the table: on its largest face, its preferred side up (the side its
 * view direction looks at), its long side across the screen.
 */
function restQuaternion(model: VariantModel): THREE.Quaternion {
  const size = sizeOf(model.bounds);
  const view = viewDirection(model.file);
  const axis = size.indexOf(Math.min(...size));
  const up = new THREE.Vector3();
  up.setComponent(axis, view.getComponent(axis) < 0 ? -1 : 1);
  const q = new THREE.Quaternion().setFromUnitVectors(up, Y);
  const ext = extentOf(model, q);
  if (ext.z > ext.x) q.premultiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2));
  // Of the two ways round: if the model's own up now lies flat, it points to the screen's
  // top (labels and screens read the right way up); else the preferred side leans toward
  // the viewer.
  const modelUp = Y.clone().applyQuaternion(q);
  const flip = Math.abs(modelUp.y) < 0.5 ? modelUp.z > 0 : view.clone().applyQuaternion(q).z < 0;
  if (flip) q.premultiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.PI));
  return q;
}

/** Full size of the model's box along the world axes once turned by `q`. */
function extentOf(model: VariantModel, q: THREE.Quaternion): THREE.Vector3 {
  const out = new THREE.Vector3();
  for (const c of boxCorners(model.bounds, q)) {
    out.set(
      Math.max(out.x, Math.abs(c.x)),
      Math.max(out.y, Math.abs(c.y)),
      Math.max(out.z, Math.abs(c.z)),
    );
  }
  return out.multiplyScalar(2);
}

/** Lowest point of the model's box below its center, once turned by `q`. */
function dropOf(model: VariantModel, q: THREE.Quaternion): number {
  return -Math.min(...boxCorners(model.bounds, q).map((c) => c.y));
}

function Model({ model }: { model: VariantModel }) {
  const { scene } = useGLTF(modelUrl(model.file));
  // A clone: the same cached scene may sit in another view too. Casts and takes shadows.
  const object = useMemo(() => {
    const o = scene.clone(true);
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    return o;
  }, [scene]);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate, object]);
  const [cx, cy, cz] = centerOf(model.bounds);
  return (
    <group position={[-cx, -cy, -cz]}>
      <primitive object={object} />
    </group>
  );
}

interface SlotProps {
  model: VariantModel;
  index: number;
  x: number;
  scale: number;
  lifted: boolean;
  onHover: (index: number | null) => void;
  onDrag: (dragging: boolean) => void;
}

function Slot({ model, index, x, scale, lifted, onHover, onDrag }: SlotProps) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const rest = useMemo(() => restQuaternion(model), [model]);
  const liftRef = useRef<THREE.Group>(null);
  const turnRef = useRef<THREE.Group>(null);
  const turn = useRef(rest.clone());
  const raise = useRef(0); // 0 = lying, 1 = lifted
  const [dragging, setDragging] = useState(false);
  const up = lifted || dragging;

  useEffect(() => {
    turn.current.copy(rest);
    invalidate();
  }, [rest, invalidate]);
  useEffect(() => invalidate(), [up, invalidate]);

  // Turning: drag anywhere (the pointer may leave the part); horizontal turns it around the
  // screen's vertical, vertical around the screen's horizontal. The listeners go on at the
  // press itself, so even a quick flick right after it isn't lost.
  const stopDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDrag.current?.(), []);
  const startDrag = (x0: number, y0: number) => {
    stopDrag.current?.();
    const screenUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const screenRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const q = new THREE.Quaternion();
    let last = { x: x0, y: y0 };
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      turn.current.premultiply(q.setFromAxisAngle(screenUp, dx * TURN_PER_PX));
      turn.current.premultiply(q.setFromAxisAngle(screenRight, dy * TURN_PER_PX));
      invalidate();
    };
    const stop = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      stopDrag.current = null;
      setDragging(false);
      onDrag(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    stopDrag.current = stop;
    setDragging(true);
    onDrag(true);
  };

  const restY = (dropOf(model, rest) + 0.0005) * scale;
  useFrame((_, delta) => {
    const lift = liftRef.current;
    const holder = turnRef.current;
    if (!lift || !holder) return;
    let changed = false;
    const r = approach(raise.current, up ? 1 : 0, 9, delta, 0.001);
    if (r !== raise.current) {
      raise.current = r;
      changed = true;
    }
    // Put down: it turns back to how it lay.
    if (!up && turn.current.angleTo(rest) > 0.001) {
      turn.current.slerp(rest, 1 - Math.exp(-9 * delta));
      if (turn.current.angleTo(rest) <= 0.001) turn.current.copy(rest);
      changed = true;
    }
    if (!holder.quaternion.equals(turn.current)) {
      holder.quaternion.copy(turn.current);
      changed = true;
    }
    // Lifted: LIFT above how it lay, and never through the table however it's turned.
    const liftedY = Math.max(restY + LIFT, (dropOf(model, turn.current) + CLEARANCE) * scale);
    const y = THREE.MathUtils.lerp(restY, liftedY, raise.current);
    if (lift.position.y !== y) {
      lift.position.y = y;
      changed = true;
    }
    if (changed) invalidate();
  });

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    startDrag(e.nativeEvent.clientX, e.nativeEvent.clientY);
  };

  return (
    <group position={[x, 0, 0]}>
      {/* The slot's hit area: its whole spot on the table, flat (a tall box would cover the
          neighbours in perspective). Seen from above, pointing at the part is pointing at its
          spot, and it doesn't flicker as the part moves. Never drawn. */}
      <mesh
        position={[0, 0.005, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(index);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onHover(null);
        }}
        onPointerDown={onDown}
      >
        <boxGeometry args={[1, 0.01, 1.2]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {/* Height and turn are set each frame (useFrame), not as props. */}
      <group ref={liftRef}>
        <group ref={turnRef}>
          <group scale={scale}>
            <Suspense fallback={null}>
              <Model model={model} />
            </Suspense>
          </group>
        </group>
      </group>
    </group>
  );
}

/** Camera straight above the row (leaning toward the viewer), the row filling the width. */
function CameraFit({ count, margin }: { count: number; margin: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    if (!width || !height) return;
    // Points on the row's center line all sit at depth d, so they map linearly across the
    // canvas: slot i lands in the i-th of `count` equal columns (the labels under it),
    // inside a `margin` of headroom on every side.
    const tanH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (width / height);
    const d = (count / 2 + margin) / tanH;
    camera.fov = FOV;
    camera.near = d / 20;
    camera.far = d * 5;
    camera.up.copy(SCREEN_UP);
    camera.position.copy(TO_CAMERA).multiplyScalar(d);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, count, margin, width, height, invalidate]);
  return null;
}

function Row({
  part,
  typeIds,
  hovered,
  onHover,
  onMissing,
  onDrag,
}: PartTableProps & { onDrag: (dragging: boolean) => void }) {
  const data = useCatalog();
  // Keyed by the ids' text, not the array: a parent passing a fresh array each render must
  // not rebuild the models (that resets every part and re-renders in a loop).
  const idsKey = typeIds.join('|');
  const models = useMemo(() => {
    const all = getVariantModels(data, part);
    return idsKey.split('|').map((id) => all.find((m) => m.id === id) ?? null);
  }, [data, part, idsKey]);

  const missingKey = idsKey
    .split('|')
    .filter((_, i) => !models[i])
    .join('|');
  useEffect(() => {
    onMissing?.(missingKey ? missingKey.split('|') : []);
  }, [missingKey, onMissing]);

  // One scale for the row (the biggest part fits its slot, lying and turned), so sizes
  // compare; a much smaller part is scaled up just enough to stay readable.
  const scales = useMemo(() => {
    const fits = models.map((m) => {
      if (!m) return null;
      const ext = extentOf(m, restQuaternion(m));
      const footprint = Math.max(ext.x, ext.z);
      const diameter = new THREE.Vector3(...sizeOf(m.bounds)).length();
      return { footprint, max: Math.min(MAX_FOOTPRINT / footprint, MAX_DIAMETER / diameter) };
    });
    const common = Math.min(...fits.map((f) => f?.max ?? Infinity));
    return fits.map((f) =>
      f ? Math.min(f.max, Math.max(common, MIN_FOOTPRINT / f.footprint)) : 1,
    );
  }, [models]);

  return (
    <>
      {models.map((m, i) =>
        m ? (
          <Slot
            key={m.id}
            model={m}
            index={i}
            x={i - (typeIds.length - 1) / 2}
            scale={scales[i]}
            lifted={hovered === i}
            onHover={onHover}
            onDrag={onDrag}
          />
        ) : null,
      )}
    </>
  );
}

export interface PartTableProps {
  part: PartName;
  /** The types, in slot order (left to right). */
  typeIds: string[];
  /** The slot pointed at (here or at its label under the canvas). */
  hovered: number | null;
  onHover: (index: number | null) => void;
  /** Types that have no 3D model (their slot stays empty). */
  onMissing?: (typeIds: string[]) => void;
  /** Headroom around the slots on every side, in slots (a lifted part grows into it). */
  margin?: number;
}

/** The part's types lying on the table, filling the parent (one 1-wide slot per type). */
export default function PartTable(props: PartTableProps) {
  const [dragging, setDragging] = useState(false);
  const count = props.typeIds.length;
  const cursor = dragging ? 'cursor-grabbing' : props.hovered !== null ? 'cursor-grab' : '';
  return (
    <Canvas
      // Measure the layout box, not the on-screen one: the table's overview scales cells down,
      // and a canvas measured then would stay that small.
      resize={{ offsetSize: true }}
      shadows
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: FOV }}
      className={cursor}
      // The wheel stays with the page (scroll = moving between points).
      style={{ touchAction: 'pan-y' }}
    >
      <StudioLighting
        keyPosition={LIGHT_POSITION}
        shadows
        shadowExtent={count / 2 + (props.margin ?? 0) + 0.4}
      />
      <mesh rotation-x={-Math.PI / 2} receiveShadow raycast={NO_RAYCAST}>
        <planeGeometry args={[count + 2, 3]} />
        <shadowMaterial transparent opacity={0.42} />
      </mesh>
      <CameraFit count={count} margin={props.margin ?? 0} />
      <Suspense fallback={null}>
        <Row {...props} onDrag={setDragging} />
      </Suspense>
    </Canvas>
  );
}
