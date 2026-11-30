import { create } from "zustand";
import type { OrderStatus } from "@prisma/client";

export type KanbanOrder = {
  id: string;
  number: number;
  status: OrderStatus;
  version: number;
  clientName: string;
  currency: string;
  total: string;
  balanceDue: string;
  itemsCount: number;
  quoteResponded: boolean;
};

type KanbanState = {
  orders: KanbanOrder[];
  setOrders: (o: KanbanOrder[]) => void;
  moveOptimistic: (id: string, to: OrderStatus) => void;
};

export const useKanbanStore = create<KanbanState>((set) => ({
  orders: [],
  setOrders: (orders) => set({ orders }),
  moveOptimistic: (id, to) =>
    set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status: to } : o)) })),
}));
