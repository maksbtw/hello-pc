import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bvh, Html, useGLTF } from '@react-three/drei';
import gsap from 'gsap';
import { ASSEMBLY_PARTS, centerOf, modelUrl, useCatalog } from './catalog';
import { useListHover } from '../explore/listHover';
import { useAppStore } from '../store/useAppStore';
import type { PartName } from '../data/parts';
import { THEME } from '../theme';
import StudioLighting from './StudioLighting';
import { boxCorners } from './stage';

/**
 * Explore scene (Max): a computer lying on the workbench, seen from above.
 *
 * The page's cutting mat is the table. The camera looks down at it and never orbits, so the
 * 3D scene and the flat mat stay one surface. The PC lies on its side with the open side up
 * (as when you build one) and casts a real shadow on the mat from one fixed light at the
 * top left of the screen. Dragging turns the PC on the table (the shadow follows, the light
 * stays). Picking a part highlights it in place; the side panel describes it and leads to
 * the part's own point, where it can be turned in 3D.
 *
 * Offline-first lighting (no HDRI from a CDN). Renders only on change (frameloop="demand").
 */

// Highlight color = the design system's --accent token.
const HIGHLIGHT_COLOR = THEME.accentInk;

// Reduced motion: the PC jumps to where it's going.
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

// Turns off raycasting for a mesh (adds no intersections).
const NO_RAYCAST = () => {};

// World: the table is the plane y = 0. The screen's top is world -X, its left is world +Z.
const SCREEN_UP = new THREE.Vector3(-1, 0, 0);
const FOV = 30;
// The camera leans toward the viewer, so the case reads as a box lying on the mat.
const TILT = THREE.MathUtils.degToRad(18);
const TO_CAMERA = new THREE.Vector3(Math.sin(TILT), Math.cos(TILT), 0);
// Share of the view the PC takes.
const PC_FILL = 0.7;
// Zoom (camera distance factor) limits.
const ZOOM_MIN = 0.45;
const ZOOM_MAX = 1.8;
// The one light: high up at the top left of the screen, so shadows fall to the bottom right.
const LIGHT_POSITION: [number, number, number] = [-1.2, 3.2, 1.4];

// The PC lies on its side, open side up: model +X → world +Y (the case top → screen top).
const PC_QUAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

/** Mutable view state shared by the pieces below (one explore scene at a time). */
const view = {
  /** PC turn on the table (radians) and its target. */
  spin: 0,
  spinTarget: 0,
  /** Camera distance factor. */
  zoom: 1,
  /** Camera distance to the table center at zoom 1. */
  distance: 1.3,
  /** Height of the PC lying on the mat. */
  pcTop: 0.23,
};

function LoadingScreen() {
  return (
    <Html center>
      <div className="font-mono text-sm text-text-muted">Loading scene…</div>
    </Html>
  );
}

/** Damped step toward a target that lands exactly on it (so callers can tell "settled"). */
function approach(current: number, target: number, lambda: number, delta: number, eps: number) {
  if (REDUCED_MOTION.matches) return target;
  const next = THREE.MathUtils.damp(current, target, lambda, delta);
  return Math.abs(next - target) < eps ? target : next;
}

function setCursor(cursor: string) {
  document.body.style.cursor = cursor;
}

// --- The PC on the table ----------------------------------------------------------------

interface AssemblyPartProps {
  part: PartName;
  file: string;
  hovered: boolean;
  /** Pointed at in the panel's list: lit as strongly as the picked part, so even a small
   * part (RAM) stands out. */
  listed: boolean;
  onHover: (part: PartName) => void;
  onUnhover: () => void;
}

function AssemblyPart({ part, file, hovered, listed, onHover, onUnhover }: AssemblyPartProps) {
  const { scene } = useGLTF(modelUrl(file));
  const setSelectedPart = useAppStore((s) => s.setSelectedPart);
  const isSelected = useAppStore((s) => s.selectedPart === part);
  const invalidate = useThree((s) => s.invalidate);

  // A clone with its own materials (never mutate the shared GLTF cache); casts and takes
  // shadows (the parts shade each other inside the case).
  const { object, materials } = useMemo(() => {
    const object = scene.clone(true);
    const materials: THREE.MeshStandardMaterial[] = [];
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const cloneOne = (m: THREE.Material) => {
        const c = m.clone() as THREE.MeshStandardMaterial;
        if ('emissive' in c) {
          c.emissive.set(HIGHLIGHT_COLOR);
          c.emissiveIntensity = 0;
        }
        materials.push(c);
        return c;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(cloneOne)
        : cloneOne(mesh.material);
    });
    return { object, materials };
  }, [scene]);

  // Glow: steady on the picked part, lighter on hover.
  const emisRef = useRef(0);
  const emisTarget = useRef(0);
  emisTarget.current = isSelected || listed ? 0.2 : hovered ? 0.12 : 0;
  useEffect(() => invalidate(), [invalidate, isSelected, hovered, listed]);
  useFrame((_, delta) => {
    const emis = approach(emisRef.current, emisTarget.current, 12, delta, 0.0005);
    if (emis === emisRef.current) return;
    emisRef.current = emis;
    for (const m of materials) m.emissiveIntensity = emis;
    invalidate();
  });

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 5) return; // that was a drag, not a click
        if (!isSelected) setSelectedPart(part);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(part);
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onHover(part);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onUnhover();
      }}
    >
      <primitive object={object} />
    </group>
  );
}

function AssembledPC() {
  const data = useCatalog();
  const [hoveredPart, setHoveredPart] = useState<PartName | null>(null);
  // A part pointed at in the panel's list lights up the same way.
  const listPart = useListHover((s) => s.part);
  const outTimer = useRef<number | null>(null);
  const rootRef = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(
    () => () => {
      if (outTimer.current) window.clearTimeout(outTimer.current);
    },
    [],
  );

  // Lying on its side: where the model's frame goes so the case rests on the mat, centered.
  const offset = useMemo(() => {
    const caseAsset = data.assemblyByPart.get('Case');
    if (!caseAsset) return new THREE.Vector3();
    const corners = boxCorners(caseAsset.bounds_gltf, PC_QUAT);
    const c = new THREE.Vector3(...centerOf(caseAsset.bounds_gltf)).applyQuaternion(PC_QUAT);
    const lowY = Math.min(...corners.map((k) => k.y));
    view.pcTop = Math.max(...corners.map((k) => k.y)) - lowY;
    return new THREE.Vector3(-c.x, -(c.y + lowY), -c.z);
  }, [data]);

  // Models are in: draw them (the canvas only renders when asked).
  useEffect(() => invalidate(), [invalidate]);

  // The turn on the table (damped), driven by `view`.
  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const spin = approach(view.spin, view.spinTarget, 8, delta, 1e-4);
    if (spin === view.spin) return;
    view.spin = spin;
    root.rotation.y = spin;
    invalidate();
  });

  const onHover = (part: PartName) => {
    if (outTimer.current) {
      window.clearTimeout(outTimer.current);
      outTimer.current = null;
    }
    setHoveredPart((prev) => (prev === part ? prev : part));
    setCursor('pointer');
  };
  const onUnhover = () => {
    if (outTimer.current) window.clearTimeout(outTimer.current);
    outTimer.current = window.setTimeout(() => {
      setHoveredPart(null);
      setCursor('');
    }, 100);
  };

  return (
    <group ref={rootRef}>
      <group position={offset} quaternion={PC_QUAT}>
        {ASSEMBLY_PARTS.map((part) => {
          const asset = data.assemblyByPart.get(part);
          if (!asset) return null;
          return (
            <AssemblyPart
              key={part}
              part={part}
              file={asset.file}
              hovered={hoveredPart === part}
              listed={listPart === part}
              onHover={onHover}
              onUnhover={onUnhover}
            />
          );
        })}
      </group>
    </group>
  );
}

/** The mat as a shadow catcher: invisible except where the PC shades it. */
function MatShadow() {
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow raycast={NO_RAYCAST}>
      <planeGeometry args={[4, 4]} />
      <shadowMaterial transparent opacity={0.42} />
    </mesh>
  );
}

// --- Camera, zoom and turning ------------------------------------------------------------

const ZOOM_EVENT = 'explore:zoom';

/** Zoom the explore view: factor < 1 moves in, > 1 moves out. Callable from outside the Canvas. */
export function zoomExplore(factor: number) {
  window.dispatchEvent(new CustomEvent<number>(ZOOM_EVENT, { detail: factor }));
}

/**
 * The camera looks down at the table from a fixed direction. Its distance frames the PC for
 * the canvas size; zoom moves it closer along the same line.
 */
function CameraRig() {
  const data = useCatalog();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);

  const place = useMemo(
    () => () => {
      camera.up.copy(SCREEN_UP);
      camera.position.copy(TO_CAMERA).multiplyScalar(view.distance * view.zoom);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      invalidate();
    },
    [camera, invalidate],
  );

  useEffect(() => {
    if (!size.width || !size.height) return;
    const caseAsset = data.assemblyByPart.get('Case');
    const corners = caseAsset ? boxCorners(caseAsset.bounds_gltf, PC_QUAT) : [];
    const halfX = corners.length ? Math.max(...corners.map((c) => c.x)) : 0.23; // screen vertical
    const halfZ = corners.length ? Math.max(...corners.map((c) => c.z)) : 0.23; // horizontal
    const aspect = size.width / size.height;
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * PC_FILL;
    // Fit the open top of the case (the nearest face), not the mat under it.
    view.distance = Math.max(halfX / tanV, halfZ / (tanV * aspect)) + view.pcTop;
    camera.fov = FOV;
    camera.near = 0.05;
    camera.far = 10;
    place();
  }, [data, size, camera, place]);

  useEffect(() => {
    const onZoom = (e: Event) => {
      const factor = (e as CustomEvent<number>).detail;
      gsap.to(view, {
        zoom: THREE.MathUtils.clamp(view.zoom * factor, ZOOM_MIN, ZOOM_MAX),
        duration: REDUCED_MOTION.matches ? 0 : 0.25,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: place,
      });
    };
    window.addEventListener(ZOOM_EVENT, onZoom);
    return () => window.removeEventListener(ZOOM_EVENT, onZoom);
  }, [place]);

  return null;
}

/**
 * Dragging on the canvas turns the PC on the table: the drag follows the cursor around the
 * PC's center, like turning a box with your hand.
 */
function TurnControls() {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const el = gl.domElement;
    let down: { x: number; y: number; lastX: number; lastY: number; id: number } | null = null;
    let dragging = false;
    const center = new THREE.Vector3();

    const angleAround = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      center.set(0, view.pcTop / 2, 0).project(camera);
      const cx = r.left + ((center.x + 1) / 2) * r.width;
      const cy = r.top + ((1 - center.y) / 2) * r.height;
      return Math.atan2(y - cy, x - cx);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, id: e.pointerId };
      dragging = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      if (!dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return;
      if (!dragging) {
        dragging = true;
        el.setPointerCapture(e.pointerId);
        setCursor('grabbing');
      }
      let d = angleAround(e.clientX, e.clientY) - angleAround(down.lastX, down.lastY);
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      // Screen angles grow clockwise; a turn around +Y (toward the camera) is counterclockwise.
      view.spinTarget -= d;
      down.lastX = e.clientX;
      down.lastY = e.clientY;
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      if (dragging) {
        el.releasePointerCapture(e.pointerId);
        setCursor('');
      }
      down = null;
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  }, [gl, camera, invalidate]);

  return null;
}

export default function ExploreScene() {
  const setSelectedPart = useAppStore((s) => s.setSelectedPart);
  // Where the left button went down: to tell a CLICK from a DRAG.
  const downPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    view.spin = view.spinTarget = 0;
    view.zoom = 1;
    const onDown = (e: PointerEvent) => {
      downPos.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      setCursor('');
    };
  }, []);

  return (
    <Canvas
      // Measure the layout box, not the on-screen one: the table's overview scales cells down,
      // and a canvas measured then would stay that small.
      resize={{ offsetSize: true }}
      camera={{ position: [0.4, 1.3, 0], fov: FOV, near: 0.05 }}
      // Soft shadow maps from the one light. They re-render only with the scene.
      shadows
      // Render only when something changes, not 60 times a second while nothing moves.
      frameloop="demand"
      // Retina screens: 1.5x instead of 2x is ~45% fewer pixels and looks the same here.
      dpr={[1, 1.5]}
      // Unpick only on a CLICK on the empty mat, not on releasing a drag.
      onPointerMissed={(e) => {
        const d = downPos.current;
        const moved = d ? Math.hypot(e.clientX - d.x, e.clientY - d.y) : 0;
        if (moved < 6) setSelectedPart(null);
      }}
    >
      <StudioLighting keyPosition={LIGHT_POSITION} shadows />
      <MatShadow />

      <Suspense fallback={<LoadingScreen />}>
        <CameraRig />
        {/* Pointer picking walks a bounds tree instead of every triangle on each move. */}
        <Bvh firstHitOnly>
          <AssembledPC />
        </Bvh>
      </Suspense>

      <TurnControls />
    </Canvas>
  );
}
