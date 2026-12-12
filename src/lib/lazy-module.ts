/**
 * A module that is fetched on demand, once, and read synchronously by components afterwards. It is
 * the shape `useSyncExternalStore` needs: `subscribe` and `get`. A failed load is not kept, so the
 * next `request()` tries again (a flaky network must not disable the feature until a reload).
 */
export interface LazyModule<T> {
  /** The loaded module, or `null` until it has arrived. */
  get: () => T | null;
  subscribe: (listener: () => void) => () => void;
  /** Starts the load when it has not started. Calling it again is harmless. */
  request: () => void;
}

export function createLazyModule<T>(load: () => Promise<T>): LazyModule<T> {
  let loaded: T | null = null;
  let pending = false;
  const listeners = new Set<() => void>();

  return {
    get: () => loaded,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    request: () => {
      if (loaded !== null || pending) return;
      pending = true;
      load().then(
        (module) => {
          loaded = module;
          pending = false;
          for (const listener of listeners) listener();
        },
        () => {
          // Optional enhancement: the page keeps working without it, and a later request retries.
          pending = false;
        },
      );
    },
  };
}
