import { config } from "./zod-surface.ts";

// Zod 4 probes `new Function("")` to enable its fast parser. The production CSP has no
// 'unsafe-eval', so the probe is caught but still reported as a securitypolicyviolation. Jitless
// mode skips the probe (the parser is a little slower, irrelevant for form-sized data).
//
// The setting is global to the Zod instance, so it applies to the server's validation too
// (architecture section 8, accepted). To make sure no schema is built before it runs, this module
// re-exports `z` and, with `zod-surface.ts` (the list of what the app uses), is the only code
// allowed to import the `zod` package (ESLint `no-restricted-imports`). Import `z` from here:
// - code bundled by Next.js: `import { z } from "@/lib/zod-config"`;
// - files that plain Node runs (`scripts/**`, `prisma/seed/**` and what they import, such as
//   `src/server/config/env-schema.ts`): a relative path with the extension, because the `@/` alias
//   does not resolve under Node: `import { z } from "../../lib/zod-config.ts"`.
config({ jitless: true });

export * as z from "./zod-surface.ts";
