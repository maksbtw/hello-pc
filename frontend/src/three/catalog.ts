// Data layer for the 3D models. Reads catalog.json + assembly-manifest.json
// SERVED from public/models/ (fetched at runtime: Vite doesn't support importing
// from public/). Gives the Explore scene the list of clickable assembly parts, model
// URLs, variants and pivots/bounds for the camera focus. Loads through Suspense.
import { useGLTF } from '@react-three/drei';
import { parts } from '../data/parts';
import type { PartName } from '../data/parts';

type Vec3 = [number, number, number];

/** A part variant for the inspector (CPU desktop/mobile/server, RAM DDR4/DDR5…). */
export interface Variant {
  id: string;
  label: string;
  model: string; // .glb file name
  illustration?: string;
  panel?: string;
  refreshRateHz?: number;
}

/** A part entry in catalog.json. */
export interface CatalogPart {
  partId: string;
  assemblyModel?: string; // the Monitor has none (a peripheral)
  note?: string;
  variants: Variant[];
}

/** A part entry of the assembled PC in assembly-manifest.json. */
export interface AssemblyAsset {
  file: string;
  root: string; // name of the main node in the .glb (Case, CPU, …)
  inspection_pivot: Vec3;
  triangles: number;
  draw_calls: number;
  bounds_gltf: [Vec3, Vec3]; // [min, max]
  partId: string;
  usage: string;
}

/** A variant entry in supplementary-manifest.json (fields shared with assembly). */
interface InspectAsset {
  file: string;
  inspection_pivot: Vec3;
  bounds_gltf: [Vec3, Vec3];
}

/** Model pivot + bounds for inspection (centering and framing). */
export interface InspectInfo {
  pivot: Vec3;
  bounds: [Vec3, Vec3];
}

/** A part variant with its OWN 3D model (for the inspection row). */
export interface VariantModel {
  id: string;
  label: string;
  file: string;
  pivot: Vec3;
  bounds: [Vec3, Vec3];
}

/** Catalog data ready for the scene. */
export interface CatalogData {
  parts: Record<string, CatalogPart>;
  assemblyByPart: Map<string, AssemblyAsset>;
  assemblyModelUrls: string[];
  inspectByFile: Map<string, InspectInfo>; // pivot/bounds by file name
}

// Variant row layout: along Z (the camera looks along -X, so Z = screen horizontal).
const ROW_GAP = 0.05;
const ROW_Y = 0.2;

/** The 8 clickable parts of the assembled PC, ordered "outside in". */
export const ASSEMBLY_PARTS: PartName[] = [
  'Case',
  'Motherboard',
  'PSU',
  'GPU',
  'CPU',
  'Cooler',
  'RAM',
  'SSD',
];

/** File name → path served from public/. */
export const modelUrl = (file: string): string => `/models/${file}`;

async function fetchCatalog(): Promise<CatalogData> {
  const [catalog, assembly, supplementary] = await Promise.all([
    fetch('/models/catalog.json').then(
      (r) => r.json() as Promise<{ parts: Record<string, CatalogPart> }>,
    ),
    fetch('/models/assembly-manifest.json').then(
      (r) => r.json() as Promise<{ assets: Record<string, AssemblyAsset> }>,
    ),
    fetch('/models/supplementary-manifest.json').then(
      (r) => r.json() as Promise<{ assets: Record<string, InspectAsset> }>,
    ),
  ]);

  // Keys in assembly-manifest are by file name; we index by partId.
  const assemblyByPart = new Map<string, AssemblyAsset>();
  for (const asset of Object.values(assembly.assets)) {
    assemblyByPart.set(asset.partId, asset);
  }

  // Pivot/bounds by file name, from both manifests (assembly + variants).
  const inspectByFile = new Map<string, InspectInfo>();
  for (const a of Object.values(assembly.assets)) {
    inspectByFile.set(a.file, { pivot: a.inspection_pivot, bounds: a.bounds_gltf });
  }
  for (const a of Object.values(supplementary.assets)) {
    inspectByFile.set(a.file, { pivot: a.inspection_pivot, bounds: a.bounds_gltf });
  }

  const assemblyModelUrls = ASSEMBLY_PARTS.map((p) => assemblyByPart.get(p)?.file)
    .filter((f): f is string => Boolean(f))
    .map(modelUrl);

  for (const url of assemblyModelUrls) useGLTF.preload(url);

  return { parts: catalog.parts, assemblyByPart, assemblyModelUrls, inspectByFile };
}

// A simple Suspense cache: useCatalog() throws a promise while the data loads.
let cache: CatalogData | null = null;
let pending: Promise<CatalogData> | null = null;

export function useCatalog(): CatalogData {
  if (cache) return cache;
  if (!pending) {
    pending = fetchCatalog().then((d) => {
      cache = d;
      return d;
    });
  }
  throw pending;
}

export function getVariants(data: CatalogData, part: PartName): Variant[] {
  return data.parts[part]?.variants ?? [];
}

/**
  * Part variants with their OWN 3D model (deduped by file). id/label come from
  * parts.ts.types (curated content), matched by id: that reconciles naming
  * differences between catalog.json and parts.ts (e.g. drive sata ↔ sata-ssd).
 */
export function getVariantModels(data: CatalogData, part: PartName): VariantModel[] {
  const cat = data.parts[part];
  if (!cat) return [];
  const types = parts[part]?.types ?? [];
  const out: VariantModel[] = [];
  const seen = new Set<string>();
  for (const v of cat.variants) {
    if (seen.has(v.model)) continue;
    const info = data.inspectByFile.get(v.model);
    if (!info) continue;
    seen.add(v.model);
    const type = types.find(
      (t) => t.id === v.id || t.id.startsWith(`${v.id}-`) || v.id.startsWith(`${t.id}-`),
    );
    out.push({
      id: type?.id ?? v.id,
      label: type?.name ?? v.label,
      file: v.model,
      pivot: info.pivot,
      bounds: info.bounds,
    });
  }
  return out;
}

/** Non-suspending access to the catalog cache (for DOM outside the Canvas, e.g. the panel). */
export function getCachedCatalog(): CatalogData | null {
  return cache;
}

export const centerOf = (b: [Vec3, Vec3]): Vec3 => [
  (b[0][0] + b[1][0]) / 2,
  (b[0][1] + b[1][1]) / 2,
  (b[0][2] + b[1][2]) / 2,
];

export const sizeOf = (b: [Vec3, Vec3]): Vec3 => [
  b[1][0] - b[0][0],
  b[1][1] - b[0][1],
  b[1][2] - b[0][2],
];

/** Bounding-box center: the target for OrbitControls / camera focus. */
export function boundsCenter(a: AssemblyAsset): Vec3 {
  return centerOf(a.bounds_gltf);
}

/** Bounding-box size: to choose the camera distance. */
export function boundsSize(a: AssemblyAsset): Vec3 {
  return sizeOf(a.bounds_gltf);
}

/** Variant row layout along Z. null = the part has <2 variant models. */
export interface RowLayout {
  models: VariantModel[];
  positionsZ: number[]; // Z position of each variant's center
  rowDepth: number; // the row's extent along Z
  maxHeight: number; // the tallest model (Y), for framing
  y: number; // row height
}

export function variantRowLayout(data: CatalogData, part: PartName): RowLayout | null {
  const models = getVariantModels(data, part);
  if (models.length < 2) return null;
  const foot = models.map((m) => {
    const s = sizeOf(m.bounds);
    return Math.max(s[0], s[2]); // footprint on the floor plane
  });
  const spacing = Math.max(...foot) + ROW_GAP;
  const n = models.length;
  const positionsZ = models.map((_, i) => (i - (n - 1) / 2) * spacing);
  const rowDepth = (n - 1) * spacing + Math.max(...foot);
  const maxHeight = Math.max(...models.map((m) => sizeOf(m.bounds)[1]));
  return { models, positionsZ, rowDepth, maxHeight, y: ROW_Y };
}
