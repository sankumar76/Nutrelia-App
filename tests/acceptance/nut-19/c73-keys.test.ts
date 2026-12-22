import { describe, it } from "vitest";
import {
  DATA_COLLECTION,
  HEADER,
  INIT_PATH,
  expectClean,
  expectRuleOn,
  initSource,
  repoWithInit,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73 round 2: architecture v1.0.20 section 8 T5 / SEC-04, the
// allow-list of top-level `init` keys: dsn, dataCollection, beforeSend, spotlight, debug, and
// optionally environment and release. Any other key, and any computed or string-literal key, fails.

/** The compliant init with `entries` added inside the argument. */
const withKey = (entries: string) => repoWithInit(initSource({ entries }));

describe("C73-SEC-04: top-level init keys are an allow-list", () => {
  it("accepts exactly the five required keys", () => {
    expectClean(repoWithInit(initSource()));
  });

  it.each([
    ["environment", "environment: process.env.APP_ENV"],
    ["release", "release: process.env.VERCEL_GIT_COMMIT_SHA"],
    ["both", "environment: process.env.APP_ENV,\n  release: process.env.VERCEL_GIT_COMMIT_SHA"],
  ])("accepts the optional %s", (_title, entries) => {
    expectClean(withKey(entries));
  });

  it.each([
    "transport",
    "tunnel",
    "integrations",
    "defaultIntegrations",
    "beforeSendTransaction",
    "beforeSendSpan",
    "beforeSendLog",
    "beforeBreadcrumb",
    "ignoreErrors",
    "denyUrls",
    "allowUrls",
    "sampleRate",
    "maxBreadcrumbs",
    "enabled",
    "sendClientReports",
    "attachStacktrace",
    "normalizeDepth",
    "transportOptions",
    "stackParser",
    "tracePropagationTargets",
    "skipOpenTelemetrySetup",
    "registerEsmLoaderHooks",
    "_experiments",
    "profilesSampleRate",
    "replaysSessionSampleRate",
    "autoSessionTracking",
    "serverName",
    "initialScope",
    "sdkProcessingMetadata",
    "someKeyALaterSdkAdds",
  ])("fails the extra key %s", (key) => {
    expectRuleOn(withKey(`${key}: undefined`), "T5", INIT_PATH);
  });

  it.each([
    ["dsn", "dsn: process.env.SENTRY_DSN"],
    ["environment", "environment: process.env.APP_ENV,\n  environment: process.env.APP_ENV"],
    [
      "release",
      "release: process.env.VERCEL_GIT_COMMIT_SHA,\n  release: process.env.VERCEL_GIT_COMMIT_SHA",
    ],
  ])("fails an allowed key given twice (%s)", (_name, entries) => {
    expectRuleOn(withKey(entries), "T5", INIT_PATH);
  });

  it.each([
    ["a shorthand extra key", "transport"],
    ["a method extra key", "transport() { return null; }"],
    ["a getter extra key", "get transport() { return null; }"],
    ["an async method extra key", "async tunnel() {}"],
    ["a numeric key", "0: 1"],
    ["a string-literal extra key", '"transport": undefined'],
    ["a computed extra key", '["transport"]: undefined'],
    ["a template-literal computed key", "[`integrations`]: []"],
  ])("fails %s", (_title, entries) => {
    expectRuleOn(withKey(entries), "T5", INIT_PATH);
  });

  it.each([
    ['"dsn": process.env.SENTRY_DSN', "dsn"],
    ['"beforeSend": scrubSentryEvent', "beforeSend"],
    ['"spotlight": false', "spotlight"],
    ['"debug": false', "debug"],
  ])("fails the string-literal key %s for an allowed name", (quoted, name) => {
    const source = [
      HEADER,
      "init({",
      name === "dsn" ? `  ${quoted},` : "  dsn: process.env.SENTRY_DSN,",
      `  ${DATA_COLLECTION},`,
      name === "beforeSend" ? `  ${quoted},` : "  beforeSend: scrubSentryEvent,",
      name === "spotlight" ? `  ${quoted},` : "  spotlight: false,",
      name === "debug" ? `  ${quoted},` : "  debug: false,",
      "});",
    ].join("\n");
    expectRuleOn(repoWithInit(source), "T5", INIT_PATH);
  });

  it("fails a computed key for an allowed name", () => {
    const source = [
      HEADER,
      "init({",
      "  dsn: process.env.SENTRY_DSN,",
      `  ${DATA_COLLECTION},`,
      "  beforeSend: scrubSentryEvent,",
      '  ["spotlight"]: false,',
      "  debug: false,",
      "});",
    ].join("\n");
    expectRuleOn(repoWithInit(source), "T5", INIT_PATH);
  });
});
