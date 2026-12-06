import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beginStyleNonce, endStyleNonce, readPageNonce } from "./bridge";

// A minimal stand-in for the browser's Document and HTMLElement, enough to prove what the bridge
// does: stamp the page nonce on <style> elements while active and restore createElement after.

class FakeElement {
  nonce = "";
  constructor(readonly tagName: string) {}
}

class FakeDocument {
  scriptNonce: string | undefined = "page-nonce";

  createElement(tagName: string): FakeElement {
    return new FakeElement(tagName);
  }

  querySelector(selector: string): { nonce: string } | null {
    return selector === "script[nonce]" && this.scriptNonce !== undefined
      ? { nonce: this.scriptNonce }
      : null;
  }
}

function createFakeDocument(): Document {
  const fake = new FakeDocument();
  // cast: the bridge only uses createElement and querySelector; the fake covers both.
  return fake as unknown as Document;
}

function create(doc: Document, tag: string): { nonce: string } {
  return doc.createElement(tag);
}

beforeEach(() => {
  vi.stubGlobal("Document", FakeDocument);
  vi.stubGlobal("HTMLElement", FakeElement);
});

afterEach(() => {
  endStyleNonce();
  vi.unstubAllGlobals();
});

describe("style nonce bridge (NUT-14 AC-4: Sonner under a nonce-only CSP)", () => {
  it("stamps the page nonce on style elements while active", () => {
    const doc = createFakeDocument();
    beginStyleNonce(doc);
    expect(create(doc, "style").nonce).toBe("page-nonce");
    expect(create(doc, "STYLE").nonce).toBe("page-nonce");
  });

  it("leaves other elements alone", () => {
    const doc = createFakeDocument();
    beginStyleNonce(doc);
    expect(create(doc, "div").nonce).toBe("");
  });

  it("restores the original createElement on end", () => {
    const doc = createFakeDocument();
    beginStyleNonce(doc);
    endStyleNonce();
    expect(create(doc, "style").nonce).toBe("");
    expect(Object.hasOwn(doc, "createElement")).toBe(false);
  });

  it("SEC-01 b: restores createElement in a microtask when end is never called", async () => {
    const doc = createFakeDocument();
    beginStyleNonce(doc);
    expect(Object.hasOwn(doc, "createElement")).toBe(true);
    await Promise.resolve();
    expect(Object.hasOwn(doc, "createElement")).toBe(false);
    expect(create(doc, "style").nonce).toBe("");
  });

  it("does nothing when the page has no nonce (development, tests)", () => {
    const doc = createFakeDocument();
    Reflect.set(doc, "scriptNonce", undefined);
    beginStyleNonce(doc);
    expect(Object.hasOwn(doc, "createElement")).toBe(false);
    expect(create(doc, "style").nonce).toBe("");
  });

  it("is safe to end without a begin, and to begin twice", () => {
    const doc = createFakeDocument();
    expect(() => {
      endStyleNonce();
    }).not.toThrow();
    beginStyleNonce(doc);
    beginStyleNonce(doc);
    endStyleNonce();
    expect(Object.hasOwn(doc, "createElement")).toBe(false);
  });

  it("reads an empty nonce as no nonce", () => {
    const doc = createFakeDocument();
    Reflect.set(doc, "scriptNonce", "");
    expect(readPageNonce(doc)).toBeUndefined();
  });
});
