import { beginStyleNonce } from "./bridge";

// Side-effect module: imported just before a vendor module that inserts a <style> at import time.
// See ./bridge.ts. No-op on the server.
if (typeof document !== "undefined") beginStyleNonce(document);
