import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// NUT-14 round-1 fix B1 (SEC-01 b): `begin.ts` schedules a failsafe so `document.createElement` is
// restored even when evaluating `sonner` throws and `end.ts` never runs. QA's own check, with a
// minimal stand-in for the browser's Document (the project has no DOM test library).

class FakeElement {
  nonce = "";
  constructor(readonly tagName: string) {}
}

class FakeDocument {
  createElement(tagName: string): FakeElement {
    return new FakeElement(tagName);
  }

  querySelector(selector: string): { nonce: string } | null {
    return selector === "script[nonce]" ? { nonce: "qa-page-nonce" } : null;
  }
}

function overridden(doc: object): boolean {
  return Object.hasOwn(doc, "createElement");
}

let doc: FakeDocument;
let queued: (() => void)[];

/** Runs the microtasks that module code queued, as the engine does once the synchronous work ends. */
function drainMicrotasks(): void {
  for (const task of queued.splice(0)) task();
}

beforeEach(() => {
  vi.resetModules();
  doc = new FakeDocument();
  queued = [];
  vi.stubGlobal("Document", FakeDocument);
  vi.stubGlobal("HTMLElement", FakeElement);
  vi.stubGlobal("document", doc);
  // Hold back queued microtasks so the test can look at the state during the synchronous window
  // (an `await import()` would otherwise let the failsafe run before the first assertion).
  vi.stubGlobal("queueMicrotask", (task: () => void) => {
    queued.push(task);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("style nonce bridge failsafe (B1)", () => {
  it("B1 importing begin.ts stamps the nonce on style elements right away", async () => {
    await import("@/components/common/style-nonce/begin");
    expect(overridden(doc)).toBe(true);
    expect(doc.createElement("style").nonce).toBe("qa-page-nonce");
    expect(doc.createElement("div").nonce).toBe("");
  });

  it("B1 end.ts restores createElement at once (the normal path), and the failsafe then does nothing", async () => {
    await import("@/components/common/style-nonce/begin");
    await import("@/components/common/style-nonce/end");
    expect(overridden(doc)).toBe(false);
    expect(queued).toHaveLength(1);
    drainMicrotasks();
    expect(overridden(doc)).toBe(false);
  });

  it("B1 when end.ts never runs (the vendor import threw) the failsafe microtask restores createElement", async () => {
    await import("@/components/common/style-nonce/begin");
    expect(overridden(doc)).toBe(true);
    expect(queued).toHaveLength(1);
    drainMicrotasks();
    expect(overridden(doc)).toBe(false);
    expect(doc.createElement("style").nonce).toBe("");
  });

  it("B1 a failsafe left over from an earlier bridge does not end a later one", async () => {
    const bridge = await import("@/components/common/style-nonce/bridge");
    bridge.beginStyleNonce(doc as unknown as Document);
    bridge.endStyleNonce();
    bridge.beginStyleNonce(doc as unknown as Document);
    expect(queued).toHaveLength(2);
    // The first failsafe belongs to the bridge that already ended: the second one stays active.
    queued[0]?.();
    expect(overridden(doc)).toBe(true);
    queued[1]?.();
    expect(overridden(doc)).toBe(false);
  });

  it("B1 without the page nonce (development, tests) nothing is patched and nothing is queued", async () => {
    vi.spyOn(doc, "querySelector").mockReturnValue(null);
    await import("@/components/common/style-nonce/begin");
    expect(overridden(doc)).toBe(false);
    expect(queued).toHaveLength(0);
  });
});
