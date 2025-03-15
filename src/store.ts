import { create } from "zustand";
import { Configuration } from "@/components/configurations";

interface StoreState {
  debug: boolean;
  setDebug: (debug: boolean) => void;
  gravity: boolean;
  setGravity: (gravity: boolean) => void;
  configuration: Configuration;
  setConfiguration: (configuration: Configuration) => void;
  resetConfiguration: () => void;
}

export const useStore = create<StoreState>((set) => ({
  debug: false,
  setDebug: (debug: boolean) => set({ debug }),
  gravity: true,
  setGravity: (gravity: boolean) => set({ gravity }),
  configuration: Configuration.zero(),
  setConfiguration: (configuration: Configuration) => set({ configuration }),
  resetConfiguration: () => set({ configuration: Configuration.zero() }),
}));
