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

beforeEach(() => {
  vi.resetModules();
  doc = new FakeDocument();
  vi.stubGlobal("Document", FakeDocument);
  vi.stubGlobal("HTMLElement", FakeElement);
  vi.stubGlobal("document", doc);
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

  it("B1 end.ts restores createElement at once (the normal path)", async () => {
    await import("@/components/common/style-nonce/begin");
    await import("@/components/common/style-nonce/end");
    expect(overridden(doc)).toBe(false);
  });

  it("B1 when end.ts never runs (the vendor import threw) createElement is restored after the current task", async () => {
    await import("@/components/common/style-nonce/begin");
    expect(overridden(doc)).toBe(true);
    // A microtask or a zero-delay timer both count as "after the synchronous evaluation window".
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(overridden(doc)).toBe(false);
    expect(doc.createElement("style").nonce).toBe("");
  });
});
