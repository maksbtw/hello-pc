import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, ContactShadows } from '@react-three/drei';
import { useGLTF } from '@react-three/drei';
import gsap from 'gsap';
import {
  ASSEMBLY_PARTS,
  boundsCenter,
  boundsSize,
  centerOf,
  getVariantModels,
  modelUrl,
  useCatalog,
  variantRowLayout,
} from './catalog';
import type { VariantModel } from './catalog';
import { useAppStore } from '../store/useAppStore';
import type { PartName } from '../data/parts';
import { THEME } from '../theme';
import StudioLighting from './StudioLighting';

// Highlight color = the design system's --accent token.
const HIGHLIGHT_COLOR = THEME.accentInk;

// Reduced motion: parts and camera jump to where they're going instead of travelling there.
// Fades (opacity, glow) stay, so the change of state still reads.
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

// Turns off raycasting for a mesh (adds no intersections).
const NO_RAYCAST = () => {};

// Camera distance in the whole-PC view.
const DEFAULT_VIEW_DISTANCE = 1.0;

// The camera orientation we want after picking a part (Euler, in degrees).
const SELECT_EULER = new THREE.Euler(
  THREE.MathUtils.degToRad(-90),
  THREE.MathUtils.degToRad(90),
  THREE.MathUtils.degToRad(90),
  'XYZ',
);

/**
  * Explore scene (Max): the assembled PC from 8 assembly models at the origin.
  * Offline-first: no Environment/HDRI from a CDN; three-point lighting
  * with a warm fill in the "lamp" theme color. Clicking and highlighting
  * come in later steps.
 */

// Middle of the assembled PC (roughly the middle of the case): the OrbitControls target.
const SCENE_TARGET: [number, number, number] = [0, 0.23, 0];

// How far the picked part slides out of the PC along X (the open side is +X).
// The case is the exception and slides the other way (-X); the rest stays put.
const EXTRACT_DIST = 0.3;
const extractOffsetX = (part: PartName, selected: boolean): number =>
  selected ? (part === 'Case' ? -EXTRACT_DIST : EXTRACT_DIST) : 0;

function LoadingScreen() {
  return (
    <Html center>
      <div className="font-mono text-sm text-text-muted">Loading scene…</div>
    </Html>
  );
}

interface AssemblyPartProps {
  part: PartName;
  url: string;
  hovered: boolean;
  /** The part has ≥2 variant models → once picked we hide it (the row shows them). */
  hasVariants: boolean;
  onHover: (part: PartName) => void;
  onUnhover: () => void;
}

function AssemblyPart({ part, url, hovered, hasVariants, onHover, onUnhover }: AssemblyPartProps) {
  const { scene } = useGLTF(url);
  const setSelectedPart = useAppStore((s) => s.setSelectedPart);
  const isSelected = useAppStore((s) => s.selectedPart === part);
  const anySelected = useAppStore((s) => s.selectedPart !== null);

  // A picked part with variants hides like the rest (instead of sliding out):
  // VariantRow shows its variants. Without variants it slides out and glows as before.
  const showExtracted = isSelected && !hasVariants;

  const invalidate = useThree((s) => s.invalidate);
  const groupRef = useRef<THREE.Group>(null);
  const emisRef = useRef(0); // current emissive strength
  const opacityRef = useRef(1); // current opacity
  const emisTargetRef = useRef(0);
  const opacityTargetRef = useRef(1);
  const offsetTargetRef = useRef(0); // target slide-out along X
  const raycastOffRef = useRef(false); // whether raycasting is off right now

  // Clone the scene with its OWN materials: never mutate the shared GLTF cache
  // (README). Collect the materials (opacity) and meshes (raycast toggling).
  const { object, materials, meshes } = useMemo(() => {
    const object = scene.clone(true);
    const materials: THREE.Material[] = [];
    const meshes: THREE.Mesh[] = [];
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      meshes.push(mesh);
      const cloneOne = (m: THREE.Material) => {
        const c = m.clone();
        c.transparent = true;
        c.opacity = 1;
        if ('emissive' in c) {
          const sm = c as THREE.MeshStandardMaterial;
          sm.emissive.set(HIGHLIGHT_COLOR);
          sm.emissiveIntensity = 0;
        }
        materials.push(c);
        return c;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(cloneOne)
        : cloneOne(mesh.material);
    });
    return { object, materials, meshes };
  }, [scene]);

  // Targets by state. Hover glow only outside picking mode. Slide-out: the picked
  // part moves along X (the case the other way). When something is picked, the
  // unpicked parts go to opacity 0 (and then stop rendering).
  // Highlight only on hover (in browse mode). A picked part doesn't glow.
  emisTargetRef.current = hovered && !anySelected ? 0.22 : 0;
  opacityTargetRef.current = !anySelected || showExtracted ? 1 : 0;
  offsetTargetRef.current = extractOffsetX(part, showExtracted);

  // The canvas renders on demand: a new target needs a frame to start easing toward it.
  useEffect(() => invalidate(), [invalidate, hovered, anySelected, showExtracted]);

  // Ease emissive, opacity and position toward their targets (damped, frame-rate independent).
  // While anything is still moving, ask for the next frame; once settled, the canvas idles.
  useFrame((_, delta) => {
    let moving = false;
    // emissive
    const emis = THREE.MathUtils.damp(emisRef.current, emisTargetRef.current, 12, delta);
    if (Math.abs(emis - emisRef.current) >= 0.0005) {
      emisRef.current = emis;
      moving = true;
      for (const m of materials) (m as THREE.MeshStandardMaterial).emissiveIntensity = emis;
    }

    // opacity + visibility: keep rendering until it fades to zero (or while it comes back)
    const op = THREE.MathUtils.damp(opacityRef.current, opacityTargetRef.current, 7, delta);
    if (Math.abs(op - opacityRef.current) >= 0.0005) {
      opacityRef.current = op;
      moving = true;
      for (const m of materials) m.opacity = op;
    }
    const g = groupRef.current;
    if (g) {
      // Stop rendering only once faded out; show again when it comes back.
      g.visible = op > 0.01 || opacityTargetRef.current > 0;
      const x = REDUCED_MOTION.matches
        ? offsetTargetRef.current
        : THREE.MathUtils.damp(g.position.x, offsetTargetRef.current, 8, delta);
      if (Math.abs(x - g.position.x) >= 0.00002) {
        g.position.x = x;
        moving = true;
      }
    }
    if (moving) invalidate();

    // Raycast OFF at once when the part is about to hide, so the hidden assembly
    // doesn't catch clicks meant for the variants (opacity 0 is still raycastable).
    const off = opacityTargetRef.current === 0;
    if (off !== raycastOffRef.current) {
      raycastOffRef.current = off;
      for (const m of meshes) m.raycast = off ? NO_RAYCAST : THREE.Mesh.prototype.raycast;
    }
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 5) return; // that was a drag (orbit), not a click
        // Nothing picked → pick this part. In picking mode a click on anything but
        // the picked part (even another slid-out part) → unpick the current one.
        if (!anySelected) setSelectedPart(part);
        else if (!isSelected) setSelectedPart(null);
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
  // One source of truth for hover: no "stuck" per-part states.
  const [hoveredPart, setHoveredPart] = useState<PartName | null>(null);
  const outTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (outTimer.current) window.clearTimeout(outTimer.current);
    },
    [],
  );

  // Pointer enters: cancel the scheduled fade and set the current part.
  const onHover = (part: PartName) => {
    if (outTimer.current) {
      window.clearTimeout(outTimer.current);
      outTimer.current = null;
    }
    setHoveredPart((prev) => (prev === part ? prev : part));
    document.body.style.cursor = 'pointer';
  };
  // Pointer leaves: fade after a delay; moving straight onto another part cancels it.
  const onUnhover = () => {
    if (outTimer.current) window.clearTimeout(outTimer.current);
    outTimer.current = window.setTimeout(() => {
      setHoveredPart(null);
      document.body.style.cursor = 'default';
    }, 100);
  };

  return (
    <>
      {ASSEMBLY_PARTS.map((part) => {
        const asset = data.assemblyByPart.get(part);
        if (!asset) return null;
        return (
          <AssemblyPart
            key={part}
            part={part}
            url={modelUrl(asset.file)}
            hovered={hoveredPart === part}
            hasVariants={getVariantModels(data, part).length >= 2}
            onHover={onHover}
            onUnhover={onUnhover}
          />
        );
      })}
    </>
  );
}

// --- Variant row: models of the picked part's variants, side by side along Z. ---

function VariantInspectModel({
  model,
  z,
  y,
}: {
  model: VariantModel;
  z: number;
  y: number;
}) {
  const { scene } = useGLTF(modelUrl(model.file));
  const setFocusedVariant = useAppStore((s) => s.setFocusedVariant);
  const [hovered, setHovered] = useState(false);
  const invalidate = useThree((s) => s.invalidate);
  const emisRef = useRef(0);
  const emisTargetRef = useRef(0);

  const { object, materials } = useMemo(() => {
    const object = scene.clone(true);
    const materials: THREE.MeshStandardMaterial[] = [];
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const cloneOne = (m: THREE.Material) => {
        const c = m.clone();
        if ('emissive' in c) {
          const sm = c as THREE.MeshStandardMaterial;
          sm.emissive.set(HIGHLIGHT_COLOR);
          sm.emissiveIntensity = 0;
          materials.push(sm);
        }
        return c;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(cloneOne)
        : cloneOne(mesh.material);
    });
    return { object, materials };
  }, [scene]);

  emisTargetRef.current = hovered ? 0.22 : 0;
  useEffect(() => invalidate(), [invalidate, hovered]);
  useFrame((_, delta) => {
    const emis = THREE.MathUtils.damp(emisRef.current, emisTargetRef.current, 12, delta);
    if (Math.abs(emis - emisRef.current) < 0.0005) return;
    emisRef.current = emis;
    for (const m of materials) m.emissiveIntensity = emis;
    invalidate(); // still easing: keep frames coming (the canvas renders on demand)
  });

  const [px, py, pz] = model.pivot;
  const labelY = model.bounds[0][1] - py - 0.03; // just under the model

  return (
    <group
      position={[0, y, z]}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 5) return; // drag (orbit), not a click
        setFocusedVariant(model.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'default';
      }}
    >
      {/* Centering the model: the inspection pivot at the group's origin (README). */}
      <group position={[-px, -py, -pz]}>
        <primitive object={object} />
      </group>
      <Html center position={[0, labelY, 0]} distanceFactor={1.2} pointerEvents="none">
        <div
          className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-ui text-xs ${
            hovered
              ? 'border-accent-ink/40 bg-accent text-accent-on'
              : 'border-border bg-panel/85 text-text-muted'
          }`}
        >
          {model.label}
        </div>
      </Html>
    </group>
  );
}

function VariantRow() {
  const data = useCatalog();
  const selectedPart = useAppStore((s) => s.selectedPart);
  const layout = selectedPart ? variantRowLayout(data, selectedPart) : null;
  if (!layout) return null;

  return (
    <>
      {layout.models.map((m, i) => (
        <VariantInspectModel key={m.file} model={m} z={layout.positionsZ[i]} y={layout.y} />
      ))}
    </>
  );
}

const ZOOM_EVENT = 'explore:zoom';
const MIN_DISTANCE = 0.1;
const MAX_DISTANCE = 2.5;

/** Zoom the explore camera: factor < 1 moves in, > 1 moves out. Callable from outside the Canvas. */
export function zoomExplore(factor: number) {
  window.dispatchEvent(new CustomEvent<number>(ZOOM_EVENT, { detail: factor }));
}

/** Applies zoomExplore() requests: scales the camera's distance to the orbit target. */
function ZoomBridge() {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitLike | null;
  useEffect(() => {
    const onZoom = (e: Event) => {
      if (!controls) return;
      const factor = (e as CustomEvent<number>).detail;
      const offset = camera.position.clone().sub(controls.target);
      const dist = THREE.MathUtils.clamp(offset.length() * factor, MIN_DISTANCE, MAX_DISTANCE);
      const to = controls.target.clone().add(offset.setLength(dist));
      gsap.to(camera.position, {
        x: to.x,
        y: to.y,
        z: to.z,
        duration: 0.25,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: () => controls.update(),
      });
    };
    window.addEventListener(ZOOM_EVENT, onZoom);
    return () => window.removeEventListener(ZOOM_EVENT, onZoom);
  }, [camera, controls]);
  return null;
}

// The minimal OrbitControls interface the rig needs.
type OrbitLike = { target: THREE.Vector3; update: () => void };

/**
  * Camera flight: when selectedPart changes, animates (GSAP) the OrbitControls target
  * to the middle of the part and moves the camera in to a distance chosen from its
  * bounds, keeping the current orbit angle. Unpicking → back to the whole-PC view.
 */
function CameraRig() {
  const data = useCatalog();
  const selectedPart = useAppStore((s) => s.selectedPart);
  const focusedVariant = useAppStore((s) => s.focusedVariant);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitLike | null;
  const tween = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    if (!controls) return;

    let targetVec: THREE.Vector3;
    let distance: number;

    if (selectedPart) {
      const layout = variantRowLayout(data, selectedPart);
      if (layout) {
        // Part with variants → orbit origin on the PICKED variant (the rest of the row
        // stays visible). The distance frames the whole row.
        const focusId = focusedVariant ?? layout.models[0]?.id;
        const idx = Math.max(
          0,
          layout.models.findIndex((m) => m.id === focusId),
        );
        const m = layout.models[idx];
        const c = centerOf(m.bounds);
        const p = m.pivot;
        // Middle of the model in world space: group at [0, y, z], contents shifted by -pivot.
        targetVec = new THREE.Vector3(
          c[0] - p[0],
          layout.y + (c[1] - p[1]),
          layout.positionsZ[idx] + (c[2] - p[2]),
        );
        const vfov = THREE.MathUtils.degToRad(camera.fov);
        const aspect = camera.aspect || 1;
        const fitV = layout.maxHeight / 2 / Math.tan(vfov / 2);
        const fitH = layout.rowDepth / 2 / (Math.tan(vfov / 2) * aspect);
        distance = Math.max(fitV, fitH, 0.12) * 1.3;
      } else {
        const asset = data.assemblyByPart.get(selectedPart);
        if (!asset) return;
        // Target at the part's SLID-OUT position (middle + X offset).
        const [cx, cy, cz] = boundsCenter(asset);
        targetVec = new THREE.Vector3(cx + extractOffsetX(selectedPart, true), cy, cz);
        const [sx, sy, sz] = boundsSize(asset);
        const radius = 0.5 * Math.max(sx, sy, sz, 0.02);
        const fov = THREE.MathUtils.degToRad(camera.fov);
        distance = Math.max((radius / Math.sin(fov / 2)) * 1.6, 0.12);
      }
    } else {
      targetVec = new THREE.Vector3(...SCENE_TARGET);
      distance = DEFAULT_VIEW_DISTANCE;
    }

    // Camera target position: always aligned to SELECT_EULER (the same when
    // picking and when unpicking). Direction = local -Z rotated by the
    // Euler; the camera goes on the far side of the target, and OrbitControls
    // (lookAt + up=+Y) reproduces the same angle.
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(SELECT_EULER);
    const camDest = targetVec.clone().addScaledVector(forward, -distance);

    tween.current?.kill();
    const s = {
      cx: camera.position.x,
      cy: camera.position.y,
      cz: camera.position.z,
      tx: controls.target.x,
      ty: controls.target.y,
      tz: controls.target.z,
    };
    tween.current = gsap.to(s, {
      cx: camDest.x,
      cy: camDest.y,
      cz: camDest.z,
      tx: targetVec.x,
      ty: targetVec.y,
      tz: targetVec.z,
      duration: REDUCED_MOTION.matches ? 0 : 0.9,
      ease: 'power3.out',
      onUpdate: () => {
        camera.position.set(s.cx, s.cy, s.cz);
        controls.target.set(s.tx, s.ty, s.tz);
        controls.update();
      },
    });

    return () => {
      tween.current?.kill();
    };
  }, [selectedPart, focusedVariant, data, camera, controls]);

  return null;
}

// Contact shadow only in the whole-PC view (gone while inspecting the floating row).
function GroundShadow() {
  const anySelected = useAppStore((s) => s.selectedPart !== null);
  if (anySelected) return null;
  return (
    // Baked, not live: the shadow re-renders only for its first frames (while parts slide
    // back and fade in after unpicking), then stays frozen. The whole-PC view is static.
    <ContactShadows
      frames={45}
      position={[0, 0, 0]}
      opacity={0.45}
      scale={1.4}
      blur={2.4}
      far={1}
      resolution={1024}
    />
  );
}

export default function ExploreScene() {
  const setSelectedPart = useAppStore((s) => s.setSelectedPart);
  // Where the left button went down: to tell a CLICK from a DRAG (orbit).
  const downPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      downPos.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, []);

  return (
    <Canvas
      camera={{ position: [0.55, 0.45, 0.75], fov: 45, near: 0.01 }}
      // Render only when something changes (orbit, zoom, an animation asking for frames),
      // not 60 times a second while the model just sits there. drei's OrbitControls and
      // the GSAP camera tweens (via controls.update) request frames themselves.
      frameloop="demand"
      // Retina screens: 1.5x instead of 2x is ~45% fewer pixels and looks the same here.
      dpr={[1, 1.5]}
      // Unpick only on a CLICK off the model, not on releasing a drag
      // (an orbit that ends off the hardware shouldn't unpick).
      onPointerMissed={(e) => {
        const d = downPos.current;
        const moved = d ? Math.hypot(e.clientX - d.x, e.clientY - d.y) : 0;
        if (moved < 6) setSelectedPart(null);
      }}
    >
      <StudioLighting />

      <Suspense fallback={<LoadingScreen />}>
        <AssembledPC />
        <CameraRig />
        {/* The variant row loads lazily: its own Suspense, so the scene doesn't flash. */}
        <Suspense fallback={null}>
          <VariantRow />
        </Suspense>
        <GroundShadow />
      </Suspense>

      <ZoomBridge />
      <OrbitControls
        makeDefault
        target={SCENE_TARGET}
        enablePan={false}
        // The wheel belongs to the table (scroll = camera, see useScrollNav). Zoom is a
        // pinch or the +/- buttons, both through ZoomBridge.
        enableZoom={false}
        minDistance={MIN_DISTANCE}
        maxDistance={MAX_DISTANCE}
        // 135° = horizontal (90°) + 45° from below. No limit at the top.
        maxPolarAngle={(3 * Math.PI) / 4}
      />
    </Canvas>
  );
}
