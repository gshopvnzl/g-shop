import { create } from "zustand";

export type DraftItem = {
  key: string;
  title: string;
  productUrl: string;
  store: string;
  size: string;
  color: string;
  variant: string;
  quantity: string;
  unitPrice: string;
  notes: string;
};

export const emptyItem = (): DraftItem => ({
  key: Math.random().toString(36).slice(2),
  title: "", productUrl: "", store: "", size: "", color: "", variant: "", quantity: "1", unitPrice: "", notes: "",
});

type BuilderState = {
  items: DraftItem[];
  addItem: () => void;
  updateItem: (key: string, patch: Partial<DraftItem>) => void;
  removeItem: (key: string) => void;
  reset: () => void;
};

export const useOrderBuilder = create<BuilderState>((set) => ({
  items: [emptyItem()],
  addItem: () => set((s) => ({ items: [...s.items, emptyItem()] })),
  updateItem: (key, patch) => set((s) => ({ items: s.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) })),
  removeItem: (key) => set((s) => ({ items: s.items.length > 1 ? s.items.filter((i) => i.key !== key) : s.items })),
  reset: () => set({ items: [emptyItem()] }),
}));
