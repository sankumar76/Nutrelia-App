import { z } from "zod";

// Zod 4 probes `new Function("")` to enable its fast parser. The production CSP has no
// 'unsafe-eval', so the probe is caught but still reported as a securitypolicyviolation. Jitless
// mode skips the probe (the parser is a little slower, irrelevant for form-sized data).
// Import this module first in every client module that builds a Zod schema.
z.config({ jitless: true });
