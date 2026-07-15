import { create } from "zustand";

interface AppState {
  dbReady: boolean;
  setDbReady: (ready: boolean) => void;
  refreshTick: number;
  // bump this after any write so screens listening to it know to refetch
  triggerRefresh: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  dbReady: false,
  setDbReady: (ready) => set({ dbReady: ready }),
  refreshTick: 0,
  triggerRefresh: () => set((s) => ({ refreshTick: s.refreshTick + 1 })),
}));
