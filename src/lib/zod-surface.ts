// The part of Zod the app uses, as named re-exports. `src/lib/zod-config.ts` exposes this file as
// `z`. It is a short explicit list on purpose: the bundler cannot drop the unused parts of a
// namespace object, so `export { z } from "zod"` shipped all of Zod (every locale, the JSON-schema
// converter, every format) to the browser: about 108 KiB gzipped on /register, against a 200 KiB
// route budget. With this list only what the schemas call is bundled (NFR-01, architecture section 7).
//
// Add a name here when a schema needs one, and nothing else. No imports other than `zod`: files that
// plain Node runs (`env-schema.ts`) load it too.

export {
  config,
  email,
  enum,
  literal,
  looseObject,
  object,
  record,
  string,
  unknown,
  url,
} from "zod";
export type { ZodError, ZodType, infer } from "zod";
