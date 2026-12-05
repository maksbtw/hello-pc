import type {
  SimulationResponse,
  Step,
  SsdStep,
  RamStep,
  CpuDecodeStep,
  TextEncodeStep,
  RasterStep,
  DisplayStep,
  MouseStep,
} from '../types/api';

/**
  * The simulation is computed entirely in the frontend: no dependency on the backend.
  * Every step gets data derived straight from the typed text (ASCII/UTF-8).
  * (The views compute most things from `text` in the store anyway; this is a consistent contract.)
 */

export interface SimulationResult {
  data: SimulationResponse;
  usedFallback: boolean;
}

const enc = new TextEncoder();
const hex4 = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(4, '0');
const bin8 = (n: number) => n.toString(2).padStart(8, '0');

/** Builds a full, valid simulation response from the text alone. */
export function buildSimulation(text: string): SimulationResponse {
  const input = text || 'Hello';
  const chars = [...input];
  const bytes = Array.from(enc.encode(input));

  const mouse: MouseStep = {
    id: 'mouse',
    component: 'mouse',
    bytes: [0, 0, 0, 0],
    labels: ['dx', 'dy', 'buttons', 'wheel'],
  };

  const ssd: SsdStep = {
    id: 'ssd',
    component: 'ssd',
    bytes,
    highlight: [0, bytes.length],
  };

  const rows: RamStep['rows'] = [];
  for (let i = 0; i < bytes.length; i += 4) {
    rows.push({ address: hex4(i), bytes: bytes.slice(i, i + 4) });
  }
  const ram: RamStep = { id: 'ram', component: 'ram', rows, highlight: [0, bytes.length] };

  const cpu: CpuDecodeStep = {
    id: 'cpu-decode',
    component: 'cpu',
    instructions: chars.map((ch, i) => ({
      address: hex4(i * 4),
      bytes: [184, enc.encode(ch)[0] ?? 0, 0, 0],
      asm: `MOV AX, '${ch}'`,
    })),
    currentIndex: 0,
  };

  const textEncode: TextEncodeStep = {
    id: 'text-encode',
    component: 'cpu',
    chars: chars.map((ch) => {
      const b = Array.from(enc.encode(ch));
      return { char: ch, bytes: b, binary: b.map(bin8) };
    }),
  };

  // The Raster/Display views draw their own image from the text (canvas); here only
  // a valid, minimal shape that matches the types.
  const raster: RasterStep = { id: 'raster', component: 'gpu', width: 0, height: 0, pixels: [] };
  const display: DisplayStep = {
    id: 'display',
    component: 'monitor',
    width: 0,
    height: 0,
    sample: [],
  };

  const steps: Step[] = [mouse, ssd, ram, cpu, textEncode, raster, display];
  return { input, steps };
}

/** An async signature kept for convenient calls: computed locally, no network. */
export async function postSimulation(text: string): Promise<SimulationResult> {
  return { data: buildSimulation(text), usedFallback: false };
}
