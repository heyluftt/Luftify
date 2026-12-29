type Subscribe = (check: () => void) => () => void;

export function until(holds: () => boolean, subscribe: Subscribe, signal: AbortSignal, maxMs?: number): Promise<void> {
  if (signal.aborted || holds()) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      unsubscribe();
      resolve();
    };
    const timer = maxMs === undefined ? undefined : window.setTimeout(finish, maxMs);
    signal.addEventListener("abort", finish);
    const unsubscribe = subscribe(() => { if (holds()) finish(); });
  });
}

export const pause = (ms: number, signal: AbortSignal) => until(() => ms <= 0, () => () => undefined, signal, ms);

// only stops waiting, the work goes on
export function within<T>(work: Promise<T>, ms: number): Promise<T | undefined> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(undefined), ms);
    const finish = (value?: T) => { window.clearTimeout(timer); resolve(value); };
    work.then(finish, () => finish());
  });
}
