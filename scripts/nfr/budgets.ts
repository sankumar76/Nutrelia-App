// The budgets, baselines and URLs of `.github/workflows/nfr.yml`, in one place (C51, architecture
// section 7 "C51 measurement ruling", v1.0.11). `.github/lighthouserc.json` repeats the LCP and CLS
// limits for the guest pass because JSON cannot import them; a G-09 test pins the two copies together.

/** Largest Contentful Paint limit of every Lighthouse URL, ms (NFR-01). Error level. */
export const LCP_MAX_MS = 2000;
/** Cumulative Layout Shift limit (C32). Error level. */
export const CLS_MAX = 0.1;
/** Unthrottled server response limit of every probe, ms (PRF-04). Error level. */
export const SERVER_RESPONSE_MAX_MS = 600;
/** A probe median above this is reported as a warning and never fails (v1.0.11 R3). */
export const SERVER_RESPONSE_WARN_MS = 200;
/** An LCP median above this multiple of the recorded runner baseline is a warning (R4). */
export const LCP_BASELINE_FACTOR = 1.2;

/** Runs per Lighthouse URL; the median of these is judged. */
export const RUNS_PER_URL = 3;
/** Timed requests per probe, after the warm-ups. */
export const PROBE_SAMPLES = 10;
/** Requests per probe that are sent and discarded (connection set-up, function start-up). */
export const PROBE_WARMUPS = 2;
/** Each probe request is aborted after this long, so a hung server fails fast. */
export const PROBE_TIMEOUT_MS = 10_000;

/** `perf` preset throttling that every report must show (R2); a preset change fails the run. */
export const REQUIRED_THROTTLING_METHOD = "devtools";

/** The run whose medians are the runner baselines below. Lower one with a test-plan line; raising needs a review. */
export const BASELINE_RUN_ID = "49293152104";

/** The binding NFR-01 URL (D-024 (3)). */
export const DIARY_PATH = "/diary/2026-11-18";
/** `/diary/<date>`: where the entry point `/` must lead. */
export const DATED_DIARY = /^\/diary\/\d{4}-\d{2}-\d{2}$/;
/** The entry-point LCP estimate keeps this v1.0.9 figure as a label only; it never fails or warns. */
export const ENTRY_ESTIMATE_LABEL_MS = 2600;

/** What a Lighthouse URL is held to. */
export interface PagePlan {
  /** The path Lighthouse is asked for. */
  readonly requested: string;
  /** The path every run must end on: a silent redirect to /login must never pass (C51). */
  readonly finalPath: RegExp;
  /** Runner LCP median of `BASELINE_RUN_ID`, ms. */
  readonly lcpBaselineMs: number;
}

export const DIARY_PLAN: PagePlan = {
  requested: DIARY_PATH,
  finalPath: /^\/diary\/2026-11-18$/,
  lcpBaselineMs: 1353,
};
export const REGISTER_PLAN: PagePlan = {
  requested: "/register",
  finalPath: /^\/register$/,
  lcpBaselineMs: 1379,
};
export const LOGIN_PLAN: PagePlan = {
  requested: "/login",
  finalPath: /^\/login$/,
  lcpBaselineMs: 1340,
};

/** Guest pass: pages a guest can open, each answering where it was asked (no redirect). */
export const GUEST_PLANS: readonly PagePlan[] = [REGISTER_PLAN, LOGIN_PLAN];
/** Signed-in pass: the Diary. `/` is not a Lighthouse URL (the cookie does not survive the redirect). */
export const SIGNED_IN_PLANS: readonly PagePlan[] = [DIARY_PLAN];

export type ProbeName = "register" | "login" | "not-found" | "diary" | "entry";

export interface ProbeSpec {
  readonly path: string;
  /** The exact status; `entry` is a 307 and the Diary a 200, so a redirect never passes as the page. */
  readonly expectedStatus: number;
  /** True when the probe sends the saved session. */
  readonly signedIn: boolean;
}

/** Every URL whose unthrottled server response is judged (PRF-04). */
export const PROBES: Readonly<Record<ProbeName, ProbeSpec>> = {
  register: { path: "/register", expectedStatus: 200, signedIn: false },
  login: { path: "/login", expectedStatus: 200, signedIn: false },
  "not-found": { path: "/nfr-no-such-page", expectedStatus: 404, signedIn: false },
  diary: { path: DIARY_PATH, expectedStatus: 200, signedIn: true },
  entry: { path: "/", expectedStatus: 307, signedIn: true },
};

export const PROBE_NAMES: readonly ProbeName[] = [
  "register",
  "login",
  "not-found",
  "diary",
  "entry",
];

export function isProbeName(value: string): value is ProbeName {
  return Object.hasOwn(PROBES, value);
}
