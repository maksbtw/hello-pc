// The part under the pointer (or keyboard focus) in the panel's parts list, so the 3D scene
// can light it up in the PC. Kept apart from useAppStore, which is a frozen contract.
import { create } from 'zustand';
import type { PartName } from '../data/parts';

type ListHover = {
  part: PartName | null;
  set: (part: PartName | null) => void;
};

export const useListHover = create<ListHover>((set) => ({
  part: null,
  set: (part) => set({ part }),
}));
