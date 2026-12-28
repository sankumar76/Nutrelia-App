import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Settled } from "./auth-outcome";

// NUT-117 AC-3: the timing and ordering rules of the landing page, without a browser. Focus and the
// pasted link are covered end to end.

vi.mock("@/actions/auth", () => ({ verifyEmailAction: vi.fn() }));

const { createLinkVerifier } = await import("./use-verify-link");

const CONFIRMED: Settled = { result: { ok: true, data: null } };
const REFUSED: Settled = { result: { ok: false, error: { code: "VALIDATION", message: "no" } } };
const FAULT: Settled = { thrown: new Error("network") };

/** A post the test answers when it likes, one per call. */
function deferredPost() {
  const answers: ((settled: Settled) => void)[] = [];
  const post = vi.fn<(token: string) => Promise<Settled>>(
    () =>
      new Promise<Settled>((resolve) => {
        answers.push(resolve);
      }),
  );
  return { post, answer: (call: number, settled: Settled) => answers[call]?.(settled) };
}

function start() {
  const shown: string[] = [];
  const { post, answer } = deferredPost();
  const verifier = createLinkVerifier(post, (view) => {
    shown.push(view.kind);
  });
  return { verifier, post, answer, shown };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("showing Checking only after 300 ms (AC-3)", () => {
  it("shows nothing for 299 ms, Checking at 300 ms, then the result", async () => {
    const { verifier, post, answer, shown } = start();
    const done = verifier.verify("t1");
    await vi.advanceTimersByTimeAsync(299);
    expect(shown).toEqual(["reading"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(shown).toEqual(["reading", "checking"]);
    answer(0, CONFIRMED);
    await done;
    expect(shown).toEqual(["reading", "checking", "confirmed"]);
    expect(post).toHaveBeenCalledExactlyOnceWith("t1");
  });

  it("never shows Checking when the answer comes first", async () => {
    const { verifier, answer, shown } = start();
    const done = verifier.verify("t1");
    answer(0, REFUSED);
    await done;
    await vi.advanceTimersByTimeAsync(1000);
    expect(shown).toEqual(["reading", "expired"]);
  });

  it("drops the pending Checking when the page goes away", async () => {
    const { verifier, shown } = start();
    void verifier.verify("t1");
    verifier.cancel();
    await vi.advanceTimersByTimeAsync(1000);
    expect(shown).toEqual(["reading"]);
  });
});

describe("a fault and the retry (AC-3)", () => {
  it("offers a retry after a fault, and the retry can succeed", async () => {
    const { verifier, post, answer, shown } = start();
    const first = verifier.verify("t1");
    answer(0, FAULT);
    await first;
    expect(shown.at(-1)).toBe("failed");
    const second = verifier.verify("t1");
    answer(1, CONFIRMED);
    await second;
    expect(shown.at(-1)).toBe("confirmed");
    expect(post).toHaveBeenCalledTimes(2);
  });
});

describe("a newer link wins (AC-3)", () => {
  it("ignores the answer of the older link, whenever it arrives", async () => {
    const { verifier, answer, shown } = start();
    const older = verifier.verify("old");
    const newer = verifier.verify("new");
    answer(0, REFUSED);
    await older;
    expect(shown).toEqual(["reading", "reading"]);
    await vi.advanceTimersByTimeAsync(300);
    expect(shown.at(-1)).toBe("checking");
    answer(1, CONFIRMED);
    await newer;
    expect(shown.at(-1)).toBe("confirmed");
    expect(shown).not.toContain("expired");
  });
});
