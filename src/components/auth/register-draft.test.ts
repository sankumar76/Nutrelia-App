import { afterEach, describe, expect, it } from "vitest";
import { dropRegisterDraft, keepRegisterDraft, readRegisterDraft } from "./register-draft";

// NUT-119 AC-3: what the register form keeps while the person reads the privacy notice.

const VALUES = {
  username: "asha_01",
  email: "asha@example.test",
  dateOfBirth: "1990-01-01",
  password: "Tr0ub4dor&3 horse",
  privacyConsent: true,
};

afterEach(dropRegisterDraft);

describe("the register draft", () => {
  it("keeps the typed values and the tick, never the password", () => {
    keepRegisterDraft(VALUES);
    expect(readRegisterDraft()).toEqual({ ...VALUES, password: "" });
    expect(JSON.stringify(readRegisterDraft())).not.toContain(VALUES.password);
  });

  it("can be read again until it is dropped, then it is gone", () => {
    keepRegisterDraft(VALUES);
    expect(readRegisterDraft()).toBeDefined();
    expect(readRegisterDraft()).toBeDefined();
    dropRegisterDraft();
    expect(readRegisterDraft()).toBeUndefined();
  });

  it("holds nothing before the notice link was used", () => {
    expect(readRegisterDraft()).toBeUndefined();
  });
});
