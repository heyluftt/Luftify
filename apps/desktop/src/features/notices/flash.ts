import { create } from "zustand";

export interface Flash {
  id: number;
  tone: "done" | "error";
  title: string;
  text?: string | undefined;
}

/** not kept under the bell */
export const useFlash = create<{ flash?: Flash | undefined }>(() => ({}));

let lastId = 0;

export const showFlash = (flash: Omit<Flash, "id">) => useFlash.setState({ flash: { ...flash, id: ++lastId } });
export const closeFlash = (id: number) =>
  useFlash.setState((state) => state.flash?.id === id ? { flash: undefined } : state);
