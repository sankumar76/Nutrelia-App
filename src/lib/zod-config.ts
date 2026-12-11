import { z } from "zod";

// Zod 4 probes `new Function("")` to enable its fast parser. The production CSP has no
// 'unsafe-eval', so the probe is caught but still reported as a securitypolicyviolation. Jitless
// mode skips the probe (the parser is a little slower, irrelevant for form-sized data).
// Import this module first in every client module that builds a Zod schema. Never import it from a
// shared or server schema module: the setting is global to the Zod instance, so the server would
// lose the fast parser on its own validation path (PRF-06, NFR-11).
z.config({ jitless: true });
