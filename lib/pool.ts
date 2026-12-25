const running = new Map<string, Promise<unknown>>();

/** Shares one run between callers who ask for the same thing at the same moment, so it's paid for once. */
export function once<T>(key: string, task: () => Promise<T>): Promise<T> {
  const found = running.get(key) as Promise<T> | undefined;
  if (found) return found;
  const run = task().finally(() => running.delete(key));
  running.set(key, run);
  return run;
}

/** Allows at most `limit` tasks at once; the rest wait their turn in order. */
export function limiter(limit: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (active >= limit) await new Promise<void>((resolve) => waiting.push(resolve));
    else active++;
    try {
      return await task();
    } finally {
      // Hand the slot straight to the next task so the count never overshoots.
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}
