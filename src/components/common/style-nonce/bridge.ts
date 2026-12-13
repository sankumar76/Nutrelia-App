/**
 * Nonce bridge for libraries that insert a `<style>` element at import time (Sonner does).
 *
 * The production CSP allows styles only from 'self' or with the request nonce (architecture
 * section 8, no 'unsafe-inline'). Sonner creates its `<style>` while its module is evaluated and
 * cannot add a nonce, so the browser blocks it and reports a violation on every page. While the
 * bridge is active, `document.createElement("style")` stamps the page's nonce on the new element.
 * It is active only between `begin.ts` and `end.ts`, that is, for the synchronous evaluation of
 * one vendor module (a microtask ends it anyway if that module throws). The nonce is read from the
 * page's own script elements, so no new copy of it is exposed to CSS selectors.
 */

let restoreCreateElement: (() => void) | undefined;

/** Nonce of the page's scripts, or undefined when the page has none (development, tests). */
export function readPageNonce(doc: Document): string | undefined {
  const nonce = doc.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
  return nonce === undefined || nonce === "" ? undefined : nonce;
}

/** Starts stamping the page nonce on `<style>` elements created through `doc.createElement`. */
export function beginStyleNonce(doc: Document): void {
  if (restoreCreateElement !== undefined) return;
  const nonce = readPageNonce(doc);
  if (nonce === undefined) return;

  const original: unknown = Reflect.get(Document.prototype, "createElement");
  if (typeof original !== "function") return;

  Object.defineProperty(doc, "createElement", {
    configurable: true,
    value: (tagName: string, options?: ElementCreationOptions): HTMLElement => {
      const element: unknown = Reflect.apply(original, doc, [tagName, options]);
      if (!(element instanceof HTMLElement))
        throw new TypeError("createElement returned no element");
      if (tagName.toLowerCase() === "style") element.nonce = nonce;
      return element;
    },
  });
  const restore = () => {
    // Removing the own property reveals the untouched `Document.prototype.createElement`.
    Reflect.deleteProperty(doc, "createElement");
  };
  restoreCreateElement = restore;
  // Failsafe (SEC-01 b): if evaluating the vendor module throws, `end.ts` never runs and the patch
  // would stamp the page nonce on every later <style>. Synchronous module evaluation finishes
  // before a microtask runs, so on the normal path `end.ts` has already restored and this is a
  // no-op; it never ends a bridge that a later `beginStyleNonce` started.
  queueMicrotask(() => {
    if (restoreCreateElement === restore) endStyleNonce();
  });
}

/** Stops stamping and restores the original `createElement`. Safe to call when not active. */
export function endStyleNonce(): void {
  restoreCreateElement?.();
  restoreCreateElement = undefined;
}
