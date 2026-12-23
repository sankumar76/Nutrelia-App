import { describe, expect, it } from "vitest";
import { fail, ok } from "@/lib/result";
import { attachRequestId, currentRequestId, runWithRequestId } from "./request-context";

// NUT-116 AC-1: the request ID is carried to every log line and set on an INTERNAL result.

const REQUEST_ID = "req-0123456789";

describe("request context carrier (AC-1)", () => {
  it("has no ID outside a request", () => {
    expect(currentRequestId()).toBeUndefined();
  });

  it("carries the ID into synchronous and asynchronous continuations", async () => {
    await runWithRequestId(REQUEST_ID, async () => {
      expect(currentRequestId()).toBe(REQUEST_ID);
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 1));
      expect(currentRequestId()).toBe(REQUEST_ID);
    });
    expect(currentRequestId()).toBeUndefined();
  });

  it("keeps two concurrent requests apart", async () => {
    const seen: string[] = [];
    const run = (id: string, delay: number) =>
      runWithRequestId(id, async () => {
        await new Promise((resolve) => setTimeout(resolve, delay));
        seen.push(`${id}:${String(currentRequestId())}`);
      });
    await Promise.all([run("first-request-1", 5), run("second-request-2", 1)]);
    expect(seen.sort()).toEqual([
      "first-request-1:first-request-1",
      "second-request-2:second-request-2",
    ]);
  });

  it.each([null, undefined, "", "short", "has a space in it", `${REQUEST_ID}\nlevel=info`])(
    "ignores a missing or malformed ID (%j) and still runs the callback",
    (bad) => {
      expect(runWithRequestId(bad, () => ({ ran: true, id: currentRequestId() }))).toEqual({
        ran: true,
        id: undefined,
      });
    },
  );
});

describe("attachRequestId (AC-1, architecture section 6)", () => {
  it("sets requestId on an INTERNAL failure inside a request, keeping the other fields", () => {
    const result = runWithRequestId(REQUEST_ID, () =>
      attachRequestId(fail("INTERNAL", "Something went wrong.")),
    );
    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: "Something went wrong.", requestId: REQUEST_ID },
    });
  });

  it("leaves every other code, and a success, unchanged", () => {
    runWithRequestId(REQUEST_ID, () => {
      const validation = fail("VALIDATION", "Check the form.");
      const success = ok({ id: 1 });
      expect(attachRequestId(validation)).toBe(validation);
      expect(attachRequestId(success)).toBe(success);
    });
  });

  it("leaves an INTERNAL failure unchanged outside a request", () => {
    const internal = fail("INTERNAL", "Something went wrong.");
    expect(attachRequestId(internal)).toBe(internal);
  });
});
