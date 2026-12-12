import { describe, expect, it, vi } from "vitest";
import { createLazyModule } from "./lazy-module";

// NUT-15 PRF-02: the module behind the rail tooltips loads on demand, once.

describe("createLazyModule", () => {
  it("holds nothing and loads nothing until it is requested", () => {
    const load = vi.fn(() => Promise.resolve({ ready: true }));
    const lazy = createLazyModule(load);
    expect(lazy.get()).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it("loads once however often it is requested, then hands the module out and tells listeners", async () => {
    const loadedModule = { ready: true };
    const load = vi.fn(() => Promise.resolve(loadedModule));
    const lazy = createLazyModule(load);
    const listener = vi.fn();
    lazy.subscribe(listener);

    lazy.request();
    lazy.request();
    await vi.waitFor(() => {
      expect(lazy.get()).toBe(loadedModule);
    });
    lazy.request();

    expect(load).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledOnce();
  });

  it("stops telling a listener that has unsubscribed", async () => {
    const lazy = createLazyModule(() => Promise.resolve("done"));
    const listener = vi.fn();
    const unsubscribe = lazy.subscribe(listener);
    unsubscribe();
    lazy.request();
    await vi.waitFor(() => {
      expect(lazy.get()).toBe("done");
    });
    expect(listener).not.toHaveBeenCalled();
  });

  it("keeps nothing from a failed load and tries again on the next request", async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("second try");
    const lazy = createLazyModule(load);

    lazy.request();
    await vi.waitFor(() => {
      expect(load).toHaveBeenCalledOnce();
    });
    expect(lazy.get()).toBeNull();

    // Let the rejection handler run before the next request.
    await new Promise((resolve) => setTimeout(resolve, 0));
    lazy.request();
    await vi.waitFor(() => {
      expect(lazy.get()).toBe("second try");
    });
    expect(load).toHaveBeenCalledTimes(2);
  });
});
