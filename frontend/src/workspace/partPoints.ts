import type { PartName } from '../data/parts';

/**
 * Path of each part's own point (see README: Structure). Parts without a point of their own
 * aren't listed. Kept apart from points.tsx so the part panel can link here without an
 * import cycle.
 */
export const PART_POINT: Partial<Record<PartName, string>> = {
  RAM: '/ram',
  SSD: '/ssd',
  GPU: '/gpu',
  CPU: '/cpu-decode',
  Monitor: '/monitor',
  Motherboard: '/motherboard',
  Cooler: '/cooler',
  PSU: '/psu',
  Case: '/case',
};

/** Home of the main navigation: the 3D computer. The center nav button always leads here. */
export const APP_PATH = '/app';
export const MAIN_JOURNEY_PATH = '/main-journey';
