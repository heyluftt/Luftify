import { useEffect, useRef, useState, type PointerEvent } from "react";
import { prefersLessMotion } from "../motion/motionLevel";

const HOLD_MS = 260;
const LEAVE_MS = 280;

interface Page { key: string; index: number }

export function useStoryPages(count: number) {
  const [run, setRun] = useState(0);
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<Page>();
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  const hold = useRef<{ timer: number; held: boolean } | undefined>(undefined);
  const last = Math.max(0, count - 1);
  const key = `${run}-${index}`;

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(undefined), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const show = (next: number, forward: boolean) => {
    if (!prefersLessMotion()) setLeaving({ key, index });
    setDirection(forward ? 1 : -1);
    setIndex(next);
    setPaused(false);
  };
  const go = (wanted: number) => {
    const next = Math.max(0, Math.min(last, wanted));
    if (next !== index) show(next, next > index);
    else setPaused(false);
  };
  const replay = () => {
    show(0, false);
    setRun((value) => value + 1);
  };
  const release = () => {
    const state = hold.current;
    hold.current = undefined;
    if (!state) return undefined;
    window.clearTimeout(state.timer);
    if (state.held) setPaused(false);
    return state.held;
  };

  return {
    run, index, last, direction, paused, setPaused, go, replay,
    pages: [...(leaving && leaving.key !== key ? [{ ...leaving, leaving: true }] : []), { key, index, leaving: false }],
    pointer: {
      onPointerDown: (event: PointerEvent) => {
        if ((event.target as HTMLElement).closest("button")) return;
        const state = { timer: window.setTimeout(() => { state.held = true; setPaused(true); }, HOLD_MS), held: false };
        hold.current = state;
      },
      onPointerUp: (event: PointerEvent) => {
        if (release() !== false) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        go(event.clientX - bounds.left < bounds.width * 0.3 ? index - 1 : index + 1);
      },
      onPointerLeave: () => { release(); },
    },
  };
}
