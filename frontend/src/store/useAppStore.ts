import { create } from 'zustand';
import type { Level, SimulationResponse } from '../types/api';
import type { PartName } from '../data/parts';

/**
  * Global app store. A minimal skeleton: extend it as needed.
 */
interface AppState {
  level: Level;
  text: string;
  response: SimulationResponse | null;
  currentStep: number; // 1..7
  usedFallback: boolean; // data from the mock (the backend didn't answer)

  /** The picked part in the 3D scene (Explore). null = nothing picked. */
  selectedPart: PartName | null;
  /** The highlighted/described variant in the inspection row. null = none/default. */
  focusedVariant: string | null;

  setLevel: (level: Level) => void;
  setText: (text: string) => void;
  setResponse: (response: SimulationResponse | null) => void;
  setCurrentStep: (n: number) => void;
  setUsedFallback: (on: boolean) => void;
  /** Seam between the 3D scene (Max) and the panel (Anton). A frozen contract per PLAN.md. */
  setSelectedPart: (part: PartName | null) => void;
  setFocusedVariant: (id: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  level: 'noob',
  text: '',
  response: null,
  currentStep: 1,
  usedFallback: false,
  selectedPart: null,
  focusedVariant: null,

  setLevel: (level) => set({ level }),
  setText: (text) => set({ text }),
  setResponse: (response) => set({ response }),
  setCurrentStep: (currentStep) => set({ currentStep }),
  setUsedFallback: (usedFallback) => set({ usedFallback }),
  // Changing the part resets the highlighted variant.
  setSelectedPart: (selectedPart) => set({ selectedPart, focusedVariant: null }),
  setFocusedVariant: (focusedVariant) => set({ focusedVariant }),
}));
