import { describe, expect, it } from "vitest";
import { fragmentLink, isTokenFragment, tokenFromFragment } from "./fragment-token";

// NUT-117 AC-2 and AC-3: a mailed token travels in the URL fragment only.

const TOKEN = "eyJh.eyJl.c2ln_-9";

describe("fragmentLink", () => {
  it("puts the token after the '#', so no request line carries it", () => {
    const link = fragmentLink("https://nutrelia.example.test", "/verify-email", TOKEN);
    expect(link).toBe(`https://nutrelia.example.test/verify-email#token=${TOKEN}`);
    const url = new URL(link);
    expect(`${url.pathname}${url.search}`).toBe("/verify-email");
    expect(url.search).toBe("");
  });

  it("uses the origin of the base URL whatever its trailing slash", () => {
    expect(fragmentLink("http://localhost:3000/", "/verify-email", TOKEN)).toBe(
      `http://localhost:3000/verify-email#token=${TOKEN}`,
    );
  });
});

describe("isTokenFragment", () => {
  it.each(["#token=abc", "#token="])(
    "is true for %j, which is removed from the address",
    (hash) => {
      expect(isTokenFragment(hash)).toBe(true);
    },
  );

  it.each(["", "#main-content", "#other=1"])(
    "leaves %j in the address, so in-page links keep working",
    (hash) => {
      expect(isTokenFragment(hash)).toBe(false);
    },
  );
});

describe("tokenFromFragment", () => {
  it("reads the token of the link it built", () => {
    const { hash } = new URL(fragmentLink("http://localhost:3000", "/verify-email", TOKEN));
    expect(tokenFromFragment(hash)).toBe(TOKEN);
  });

  it.each(["", "#", "#token=", "#other=1", "token=abc", "#tokenabc"])(
    "answers no token for %j",
    (hash) => {
      expect(tokenFromFragment(hash)).toBeUndefined();
    },
  );
});
