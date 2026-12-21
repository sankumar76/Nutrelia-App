import { httpIntegration, init, type ExhaustiveDataCollection } from "@sentry/nextjs";
import { getEnv } from "@/server/config/env";
import { scrubSentryEvent } from "@/server/log/sentry-scrub";

// The one Sentry `init` of the app (architecture section 8 "Sentry contract", S1 to S6; NFR-04, threat
// B3). It runs on the Node.js server only and is reached only by the dynamic import in
// `register()` (src/instrumentation.ts), after the runtime guard and after `getEnv()` has refused any
// `SENTRY_*` variable but `SENTRY_DSN` (S6). The tripwire (tests/config/sentry-contract*.test.ts) and the
// whole-envelope test (tests/integration/sentry-envelope.test.ts) hold every line of the options below.

const { APP_ENV, SENTRY_DSN } = getEnv();

// Without a DSN there is no init: the app serves normally and nothing is sent (S2).
if (SENTRY_DSN !== undefined) {
  init({
    dsn: SENTRY_DSN,
    environment: APP_ENV,
    // S3: nothing is collected unless it is listed here. `ExhaustiveDataCollection` turns a category
    // that a later SDK adds into a type error, so nothing new is collected silently.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 5, // source lines only, no user data
    } satisfies ExhaustiveDataCollection,
    // S4: builds a new event from an allow-list; free text becomes `REDACTED`.
    beforeSend: scrubSentryEvent,
    // S6: an explicit `false` beats `SENTRY_SPOTLIGHT` and `SENTRY_DEBUG` (the env check refuses both).
    spotlight: false,
    debug: false,
    // S3 (v1.0.27): no release-health sessions. With a release known (Vercel sets one, and the SDK reads
    // it from about 40 commit variables), the default `ProcessSession` integration and the `sessions`
    // option of `Http` send session items that never pass `beforeSend`. Both are removed; the
    // replacement `Http` keeps the Next.js option and changes only `sessions`. The tripwire (T5) holds
    // this exact shape.
    integrations: (defaults) => [
      ...defaults.filter(
        (integration) => integration.name !== "ProcessSession" && integration.name !== "Http",
      ),
      httpIntegration({ disableIncomingRequestSpans: true, sessions: false }),
    ],
  });
}
