// The route registry (NUT-16). Every screen the four-width matrix, the axe scan, the keyboard check
// and the reduced-motion check cover is one row here, and adding a row is the only change a new
// screen needs (README, "Adding a screen to the matrix").
//
// Plain data on purpose: no Playwright import, so a Vitest test can validate it and read it.

export interface RouteEntry {
  /** Shown in every test title, so a failure points at one row. Unique. */
  readonly name: string;
  /** The URL path the spec visits. Unique. A dynamic route is listed with a concrete value. */
  readonly path: string;
  /**
   * `true`: the screen needs a signed-in user, so it is opened in the project's default context
   * (the one that carries the session). `false`: a guest screen, opened in a clean context with no
   * cookies, so the shared session cannot turn it into a redirect.
   */
  readonly auth: boolean;
  /** The HTTP status the page must answer with. Default 200; the not-found rows say 404. */
  readonly status?: number;
  /** The path the browser must end on after redirects. Default: `path`. */
  readonly finalPath?: string;
  /**
   * The accessible names of the controls inside `<main>` in Tab order (the skip link and the shell
   * come before them and are checked for every route). Leave it out to check only the generic
   * rules (everything reachable, in DOM order, visible focus ring, no positive tabindex).
   */
  readonly mainTabOrder?: readonly string[];
}

/** The Diary at a fixed date, so its content does not change from one run to the next. */
export const DIARY_PATH = "/diary/2026-11-18";

export const ROUTES: readonly RouteEntry[] = [
  { name: "Diary", path: DIARY_PATH, auth: true, mainTabOrder: [] },
  {
    name: "Diary, bad date (not found inside the shell)",
    path: "/diary/not-a-date",
    auth: true,
    status: 404,
    mainTabOrder: ["Back to Diary"],
  },
  {
    name: "Not found (without the shell)",
    path: "/qa-missing",
    auth: false,
    status: 404,
    mainTabOrder: ["Back to Diary"],
  },
];

/** Problems that would make the registry lie: empty, duplicate or malformed rows. */
export function registryProblems(routes: readonly RouteEntry[]): string[] {
  const problems: string[] = [];
  if (routes.length === 0) problems.push("the registry is empty");
  const names = new Set<string>();
  const paths = new Set<string>();
  for (const route of routes) {
    if (route.name.trim() === "") problems.push(`${route.path}: empty name`);
    if (names.has(route.name)) problems.push(`duplicate name: ${route.name}`);
    names.add(route.name);
    if (!route.path.startsWith("/") || route.path.includes("?") || route.path.includes("#")) {
      problems.push(`${route.name}: path must start with "/" and carry no query or hash`);
    }
    if (paths.has(route.path)) problems.push(`duplicate path: ${route.path}`);
    paths.add(route.path);
    const status = route.status ?? 200;
    if (!Number.isInteger(status) || status < 200 || status > 599) {
      problems.push(`${route.name}: status ${String(status)} is not an HTTP status`);
    }
    if (route.finalPath !== undefined && !route.finalPath.startsWith("/")) {
      problems.push(`${route.name}: finalPath must start with "/"`);
    }
  }
  return problems;
}
