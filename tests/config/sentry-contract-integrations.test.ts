import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import { expectEveryCaseToFail } from "../support/sentry-assertions";
import {
  BEFORE_SEND,
  COMPLIANT,
  DATA_COLLECTION,
  INTEGRATIONS,
  SERVER_CONFIG,
  addFiles,
  makeFile,
  makeInitFile,
  repositoryWith,
} from "../support/sentry-fixtures";

// The `integrations` key of the C54 (a) tripwire (architecture section 8 "Sentry contract", S3, T5
// `integrations` and T7 `httpIntegration`; v1.0.27, #140 item 1, NUT-116 SEC-02 = QLT-05). Release-health
// sessions never pass `beforeSend`, so the one init must drop both session sources, in exactly one
// shape. Each must-fail fixture below is the one the architecture lists; the pass case is the S3
// block verbatim.

const FILTER = `...defaults.filter(
      (integration) => integration.name !== "ProcessSession" && integration.name !== "Http",
    )`;
const HTTP = "httpIntegration({ disableIncomingRequestSpans: true, sessions: false })";
const SHAPE = (parts: string) => `integrations: (defaults) => [\n    ${parts}\n  ],`;

/** An init file whose `integrations` entry is `text` (the rest of the argument is compliant). */
const withIntegrations = (text: string) => () =>
  repositoryWith(makeInitFile(`${DATA_COLLECTION}\n  ${BEFORE_SEND}\n  ${text}`));

describe("T5 integrations (S3, v1.0.27): required, once, exactly the S3 shape", () => {
  it("passes the S3 block verbatim", () => {
    expect(sentryContractProblems(repositoryWith(COMPLIANT))).toEqual([]);
    expect(INTEGRATIONS).toContain('integration.name !== "ProcessSession"');
  });

  it.each([
    [
      "the comparisons in the other order and the name on the right",
      SHAPE(
        `...defaults.filter((integration) => "Http" !== integration.name && integration.name !== "ProcessSession"),\n    ${HTTP}`,
      ),
    ],
    [
      "other parameter names",
      `integrations: (all) => [\n    ...all.filter((item) => item.name !== "ProcessSession" && item.name !== "Http"),\n    ${HTTP},\n  ],`,
    ],
    [
      "the keys of the options in the other order",
      SHAPE(
        `${FILTER},\n    httpIntegration({ sessions: false, disableIncomingRequestSpans: true })`,
      ),
    ],
  ])("accepts %s", (_title, text) => {
    expect(sentryContractProblems(withIntegrations(text)())).toEqual([]);
  });

  expectEveryCaseToFail([
    [
      "integrations absent",
      () => repositoryWith(makeInitFile(`${DATA_COLLECTION}\n  ${BEFORE_SEND}`)),
      "T5",
    ],
    [
      "the array form, which cannot drop ProcessSession",
      withIntegrations(`integrations: [${HTTP}],`),
      "T5",
    ],
    ["a variable", withIntegrations("integrations: list,"), "T5"],
    [
      "a block body with return",
      withIntegrations(`integrations: (defaults) => {\n    return [${FILTER}, ${HTTP}];\n  },`),
      "T5",
    ],
    [
      "the Http comparison missing",
      withIntegrations(
        `integrations: (defaults) => [\n    ...defaults.filter((integration) => integration.name !== "ProcessSession"),\n    ${HTTP},\n  ],`,
      ),
      "T5",
    ],
    [
      "the ProcessSession comparison missing",
      withIntegrations(
        `integrations: (defaults) => [\n    ...defaults.filter((integration) => integration.name !== "Http"),\n    ${HTTP},\n  ],`,
      ),
      "T5",
    ],
    ["|| instead of &&", withIntegrations(INTEGRATIONS.replace("&&", "||")), "T5"],
    [
      "=== instead of !==",
      withIntegrations(INTEGRATIONS.replace('name !== "Http"', 'name === "Http"')),
      "T5",
    ],
    [
      "sessions: true",
      withIntegrations(INTEGRATIONS.replace("sessions: false", "sessions: true")),
      "T5",
    ],
    ["sessions absent", withIntegrations(INTEGRATIONS.replace(", sessions: false", "")), "T5"],
    [
      "disableIncomingRequestSpans absent",
      withIntegrations(INTEGRATIONS.replace("disableIncomingRequestSpans: true, ", "")),
      "T5",
    ],
    [
      "disableIncomingRequestSpans: false",
      withIntegrations(
        INTEGRATIONS.replace(
          "disableIncomingRequestSpans: true",
          "disableIncomingRequestSpans: false",
        ),
      ),
      "T5",
    ],
    [
      "a third key such as sessionFlushingDelayMS",
      withIntegrations(
        INTEGRATIONS.replace("sessions: false", "sessions: false, sessionFlushingDelayMS: 1"),
      ),
      "T5",
    ],
    [
      "a third element that is spotlightIntegration()",
      withIntegrations(SHAPE(`${FILTER},\n    ${HTTP},\n    spotlightIntegration()`)),
      "T5",
    ],
    [
      "a third element that is any other factory call",
      withIntegrations(SHAPE(`${FILTER},\n    ${HTTP},\n    extraIntegration()`)),
      "T5",
    ],
    ["the elements in the other order", withIntegrations(SHAPE(`${HTTP},\n    ${FILTER}`)), "T5"],
    ["a second spread", withIntegrations(SHAPE(`${FILTER},\n    ...${HTTP}`)), "T5"],
    [
      "a type annotation on the parameter",
      withIntegrations(INTEGRATIONS.replace("(defaults)", "(defaults: unknown[])")),
      "T5",
    ],
    [
      "a cast on the array",
      withIntegrations(`${INTEGRATIONS.replace(/,\s*$/, "")} as never,`),
      "T5",
    ],
    [
      "map instead of filter",
      withIntegrations(INTEGRATIONS.replace("defaults.filter", "defaults.map")),
      "T5",
    ],
    [
      "the property read as id instead of name",
      withIntegrations(INTEGRATIONS.replaceAll("integration.name", "integration.id")),
      "T5",
    ],
    [
      "defaultIntegrations present",
      () =>
        repositoryWith(
          makeInitFile(
            `${DATA_COLLECTION}\n  ${BEFORE_SEND}\n  ${INTEGRATIONS}\n  defaultIntegrations: false,`,
          ),
        ),
      "T5",
    ],
    ["integrations written twice", withIntegrations(`${INTEGRATIONS}\n  integrations: [],`), "T5"],
  ]);

  it("names the shape and the file in the message", () => {
    const problems = sentryContractProblems(withIntegrations("integrations: list,")());
    expect(problems.join("\n")).toMatch(/T5 .*src\/sentry\.server\.config\.ts:\d+: .*integrations/);
    expect(problems.join("\n")).toContain("ProcessSession");
  });
});

describe("T7 httpIntegration (S3, v1.0.27): only the init file, one direct call", () => {
  const OTHER = "src/lib/other.ts";

  expectEveryCaseToFail([
    [
      "an import in another src file",
      () =>
        addFiles(
          makeFile(
            OTHER,
            'import { httpIntegration } from "@sentry/nextjs";\nexport const keep = httpIntegration;\n',
          ),
        ),
      "T7",
      OTHER,
    ],
    [
      "a namespace read of httpIntegration in another src file",
      () =>
        addFiles(
          makeFile(
            OTHER,
            'import * as Sentry from "@sentry/nextjs";\nexport const keep = Sentry.httpIntegration;\n',
          ),
        ),
      "T7",
      OTHER,
    ],
    [
      "a second call in the init file",
      () =>
        repositoryWith(
          makeFile(
            SERVER_CONFIG,
            `${COMPLIANT.source}const again = httpIntegration({ sessions: false });\n`,
          ),
        ),
      "T7",
      SERVER_CONFIG,
    ],
    [
      "an alias in the init file",
      () =>
        repositoryWith(
          makeFile(SERVER_CONFIG, `${COMPLIANT.source}const alias = httpIntegration;\n`),
        ),
      "T7",
      SERVER_CONFIG,
    ],
    [
      "the call written through a namespace in the init file",
      () =>
        repositoryWith(
          makeFile(
            SERVER_CONFIG,
            COMPLIANT.source
              .replace(
                "import { httpIntegration, init,",
                'import * as Sentry from "@sentry/nextjs";\nimport { init,',
              )
              .replace("    httpIntegration(", "    Sentry.httpIntegration("),
          ),
        ),
      "T5",
      SERVER_CONFIG,
    ],
  ]);

  it("allows the one direct call in the init file", () => {
    expect(sentryContractProblems(repositoryWith(COMPLIANT))).toEqual([]);
  });
});
