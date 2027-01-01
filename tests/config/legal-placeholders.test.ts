import { describe, expect, it } from "vitest";
import { CONSENT_VERSION } from "../../src/config/consent";
import { asRecord, asString, readJson } from "../support/files";

// NUT-119 AC-9 (PRD 12.1, G8 condition): the legal texts sit in one `en.json` group, `Legal`, and
// every string the content owner has not approved is marked. This test lists the marked strings so
// the G8 review sees them at a glance. Approving a text means changing the text, removing it from
// the list here (and from the note) and bumping `CONSENT_VERSION`.

const MARKER = "[PLACEHOLDER";
const NOTE_KEY = "PLACEHOLDER-LEGAL";

/** Prose still to be written: marked in the text itself. */
const UNWRITTEN = [
  "privacy.contact",
  "privacy.covers",
  "privacy.githubLocation",
  "privacy.resendLocation",
  "privacy.sentryLocation",
  "privacy.why",
];
/** Wording fixed by UX 4.9.2 but not approved: listed in the group's `PLACEHOLDER-LEGAL` note. */
const UNAPPROVED = [
  "consent.descriptionAfter",
  "consent.descriptionBefore",
  "consent.link",
  "consent.label",
];

const messages = readJson("src/messages/en.json");
const legal = asRecord(messages["Legal"]);

/** Every string under a node as `[dotted path, text]`. */
function leaves(node: Record<string, unknown>, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]): [string, string][] =>
    typeof value === "string"
      ? [[`${prefix}${key}`, value]]
      : leaves(asRecord(value), `${prefix}${key}.`),
  );
}

const texts = leaves(legal).filter(([path]) => path !== NOTE_KEY);

describe("the legal placeholder guard (NUT-119 AC-9)", () => {
  it("marks the unwritten prose in the text itself", () => {
    const marked = texts.filter(([, text]) => text.includes(MARKER)).map(([path]) => path);
    expect(marked.sort()).toEqual([...UNWRITTEN].sort());
  });

  it("names the unapproved fixed wording in the group's note", () => {
    const note = asString(legal[NOTE_KEY]);
    for (const path of UNAPPROVED) expect(note).toContain(path);
  });

  it("has no legal string that is neither marked nor listed", () => {
    expect(texts.map(([path]) => path).sort()).toEqual([...UNWRITTEN, ...UNAPPROVED].sort());
  });

  it("keeps every placeholder in the `Legal` group", () => {
    const elsewhere = leaves(messages)
      .filter(([path]) => !path.startsWith("Legal."))
      .filter(([, text]) => text.includes(MARKER))
      .map(([path]) => path);
    expect(elsewhere).toEqual([]);
  });

  it("shows the consent wording of UX 4.9.2 exactly", () => {
    const consent = asRecord(legal["consent"]);
    expect(consent["label"]).toBe("I agree to how Nutrelia uses my data.");
    // The page puts one space on each side of the link.
    expect(
      [consent["descriptionBefore"], consent["link"], consent["descriptionAfter"]].join(" "),
    ).toBe("Read the privacy notice first. It is a draft for this test version.");
  });

  it("keeps a draft consent version while any legal text is unapproved (A-01, PRD 12.1)", () => {
    expect(CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-draft-\d+$/u);
  });
});
