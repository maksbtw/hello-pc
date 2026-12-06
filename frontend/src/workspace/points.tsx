// Single source of truth: every URL is one point on the table (layout: README, Structure).
// Adding a page = adding a row here (with a Component, a Skeleton and its nav config).
import { lazy, type ComponentType } from 'react';
import type { Vec } from './geometry';
import { stepMeta } from '../data/steps';
import { APP_PATH, MAIN_JOURNEY_PATH } from './partPoints';

import { Start, StartSkeleton } from '../points/Start';
import { Tour, TourSkeleton } from '../points/Tour';
import { ExploreSkeleton, SimulationSkeleton } from '../points/Skeletons';
import {
  ComponentPoint,
  CpuDecodePoint,
  PartPointSkeleton,
  TextAsNumberPoint,
  TypeDivePoint,
} from '../points/PartPoint';

// The 3D windows pull in three.js, drei and GSAP: load them as separate chunks. The
// Workspace shows their skeleton while a chunk loads. Once the landing is idle we fetch
// them in the background, so by the time someone flies down they're usually ready.
const loadExplore = () => import('../points/ExplorePoint');
const loadSimulation = () => import('../points/SimulationPoint');
const ExplorePoint = lazy(loadExplore);
const SimulationPoint = lazy(loadSimulation);

if (typeof window !== 'undefined') {
  const prefetch = () => {
    void loadExplore();
    void loadSimulation();
  };
  window.addEventListener(
    'load',
    () => ('requestIdleCallback' in window ? requestIdleCallback(prefetch) : setTimeout(prefetch, 1500)),
    { once: true },
  );
}

/**
 * Where scrolling leads from a point (README: Navigation). Scroll / ↑↓ / PageUp/PageDown
 * only ever move within the point's own column: down = deeper, up = back out. Nothing
 * moves sideways — a column is entered from the 3D computer. `home` = the "to the
 * computer" button is active.
 */
export type PointNav = {
  up?: string;
  down?: string;
  home?: boolean;
};

export type Point = {
  /** Canonical URL of the point. */
  path: string;
  /** Grid position in screens. +X = right, +Y = up. */
  pos: Vec;
  /** Name of the window (scroll hints, the HUD). */
  label: string;
  /** Name on the map's tiles, when `label` is too long for one. */
  short?: string;
  /** Group on the table (README: Structure); the map tints points by it. */
  zone: 'landing' | 'journey' | 'components' | 'peripherals';
  /** Static, or per URL for points that own sub-URLs (the journey's steps). */
  nav: PointNav | ((path: string) => PointNav);
  /** Also owns sub-URLs (path + '/...'). They change the content, not the camera. */
  prefix?: boolean;
  /** Real content: mounted only while it's the current point or one end of a flight. */
  Component: ComponentType;
  /** Cheap placeholder in the same shape: shown when the camera only flies past. */
  Skeleton: ComponentType;
  /** No minimap in the corner (/start, and the map's own screen: mapScreen.tsx). */
  noMinimap?: boolean;
};

/** Row of the main journey and the first row of components/peripherals (under /app). */
const ROW_1 = -3;
const ROW_2 = -4;

const STEPS = stepMeta.length;
const stepPath = (n: number) => `${MAIN_JOURNEY_PATH}/step/${n}`;

/** Inside the main journey scrolling walks its steps; up from the entry leaves it. */
function journeyNav(path: string): PointNav {
  const step = /\/step\/(\d+)$/.exec(path);
  if (step) {
    const n = Number(step[1]);
    return {
      up: n > 1 ? stepPath(n - 1) : MAIN_JOURNEY_PATH,
      down: n < STEPS ? stepPath(n + 1) : `${MAIN_JOURNEY_PATH}/done`,
      home: true,
    };
  }
  if (path.endsWith('/done')) return { up: stepPath(STEPS), home: true };
  // Entry: down needs your text first, so it's the form's job.
  return { up: APP_PATH, home: true };
}

/** A component/peripheral point (prototype content, see PartPoint.tsx). */
function partPoint(
  path: string,
  pos: Vec,
  label: string,
  zone: Point['zone'],
  nav: PointNav,
  Component: ComponentType,
): Point {
  return { path, pos, label, zone, nav, Component, Skeleton: PartPointSkeleton };
}

export const POINTS: Point[] = [
  // landing: the center column, read top to bottom, ending at the 3D computer.
  {
    path: '/start',
    pos: [0, 0],
    label: 'Start',
    zone: 'landing',
    nav: { down: '/about' },
    Component: Start,
    Skeleton: StartSkeleton,
    // The showcase stays clean: its sheet has its own Next.
    noMinimap: true,
  },
  {
    path: '/about',
    pos: [0, -1],
    label: 'About',
    zone: 'landing',
    nav: { up: '/start', down: APP_PATH },
    Component: Tour,
    Skeleton: TourSkeleton,
  },
  {
    path: APP_PATH,
    pos: [0, -2],
    label: 'Computer',
    short: 'PC',
    zone: 'landing',
    // No down: the journey and the parts are entered from the content (panel / model).
    nav: { up: '/about' },
    Component: ExplorePoint,
    Skeleton: ExploreSkeleton,
  },

  // main journey: right under the computer.
  {
    path: MAIN_JOURNEY_PATH,
    pos: [0, ROW_1],
    label: 'Main journey',
    short: 'Journey',
    zone: 'journey',
    nav: journeyNav,
    prefix: true,
    Component: SimulationPoint,
    Skeleton: SimulationSkeleton,
  },

  // components: left of the journey. Row 2 hangs under the row-1 point it deepens.
  // Up from row 1 = back out to the computer.
  partPoint('/ram', [-4, ROW_1], 'RAM', 'components', { up: APP_PATH, home: true }, () => (
    <ComponentPoint part="RAM" zone="components" />
  )),
  {
    ...partPoint('/ssd', [-3, ROW_1], 'Drive', 'components', { up: APP_PATH, down: '/hdd', home: true }, () => (
      <ComponentPoint part="SSD" zone="components" deeper={{ hdd: '/hdd' }} />
    )),
    short: 'SSD',
  },
  partPoint('/hdd', [-3, ROW_2], 'HDD', 'components', { up: '/ssd', home: true }, () => (
    <TypeDivePoint
      part="SSD"
      typeId="hdd"
      zone="components · drive"
      back={{ to: '/ssd', label: 'Back to drives' }}
    />
  )),
  {
    ...partPoint('/gpu', [-2, ROW_1], 'Graphics card', 'components', { up: APP_PATH, home: true }, () => (
      <ComponentPoint part="GPU" zone="components" />
    )),
    short: 'GPU',
  },
  {
    ...partPoint(
      '/cpu-decode',
      [-1, ROW_1],
      'Processor',
      'components',
      { up: APP_PATH, down: '/cpu-text-as-number', home: true },
      () => <CpuDecodePoint />,
    ),
    short: 'CPU',
  },
  {
    ...partPoint(
      '/cpu-text-as-number',
      [-1, ROW_2],
      'Text as numbers',
      'components',
      { up: '/cpu-decode', home: true },
      () => <TextAsNumberPoint />,
    ),
    short: 'UTF-8',
  },
  {
    ...partPoint('/motherboard', [-5, ROW_1], 'Motherboard', 'components', { up: APP_PATH, home: true }, () => (
      <ComponentPoint part="Motherboard" zone="components" />
    )),
    short: 'Board',
  },
  partPoint('/cooler', [-6, ROW_1], 'Cooler', 'components', { up: APP_PATH, home: true }, () => (
    <ComponentPoint part="Cooler" zone="components" />
  )),
  {
    ...partPoint('/psu', [-7, ROW_1], 'Power supply', 'components', { up: APP_PATH, home: true }, () => (
      <ComponentPoint part="PSU" zone="components" />
    )),
    short: 'PSU',
  },
  partPoint('/case', [-8, ROW_1], 'Case', 'components', { up: APP_PATH, home: true }, () => (
    <ComponentPoint part="Case" zone="components" />
  )),

  // peripherals: right of the journey.
  partPoint('/monitor', [1, ROW_1], 'Monitor', 'peripherals', { up: APP_PATH, home: true }, () => (
    <ComponentPoint part="Monitor" zone="peripherals" />
  )),
];

/** Canonical form of a pathname: no trailing slash, `/` is an alias of /start. */
function normalize(pathname: string) {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return trimmed === '/' ? '/start' : trimmed;
}

/** The point that owns `pathname`, or undefined for an unknown URL. */
export function pointFor(pathname: string): Point | undefined {
  const path = normalize(pathname);
  return POINTS.find((p) => p.path === path || (p.prefix && path.startsWith(`${p.path}/`)));
}

/** Scroll targets of `point` while its URL is `pathname`. */
export function navFor(point: Point, pathname: string): PointNav {
  return typeof point.nav === 'function' ? point.nav(normalize(pathname)) : point.nav;
}

/** Human name of a URL for hints ("↓ HDD", "↓ Step 3"). */
export function labelFor(pathname: string): string {
  const path = normalize(pathname);
  const step = /\/step\/(\d+)$/.exec(path);
  if (step) return `Step ${step[1]}`;
  if (path === `${MAIN_JOURNEY_PATH}/done`) return 'Summary';
  return pointFor(path)?.label ?? path;
}

// Fail loudly in dev: two points on one cell would render on top of each other, and a
// static nav target must be a real point.
if (import.meta.env.DEV) {
  const seen = new Set<string>();
  for (const p of POINTS) {
    const key = p.pos.join(',');
    if (seen.has(key)) throw new Error(`Two points at [${key}] (${p.path})`);
    seen.add(key);
    if (typeof p.nav === 'function') continue;
    for (const to of [p.nav.up, p.nav.down]) {
      if (to && !POINTS.some((q) => q.path === to)) throw new Error(`${p.path}: nav to unknown ${to}`);
    }
  }
  // For the miniatures' prerender script (tools/overview/shots.mjs).
  (window as unknown as { __POINT_PATHS__: string[] }).__POINT_PATHS__ = POINTS.map((p) => p.path);
}
