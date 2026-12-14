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
   * `true`: the screen needs a signed-in user, so it is opened in the project's default context,
   * which carries the session that `e2e/global-setup.ts` saved (a synthetic user it registers
   * through the form; the file lives in the git-ignored `playwright/.auth/` folder). `false`: a
   * guest screen, opened in a clean context with no cookies, so that session cannot turn it into a
   * redirect (a signed-in visitor to Register is sent on to the Diary).
   */
  readonly auth: boolean;
  /**
   * The HTTP status the page must answer with, after any redirect. Default 200; the not-found rows
   * say 404. A 3xx is not a valid value: the browser follows redirects, so model one with `finalPath`.
   */
  readonly status?: number;
  /** The path the browser must end on after redirects. Default: `path`. */
  readonly finalPath?: string;
  /**
   * The labels of the controls inside `<main>` in Tab order (the skip link and the shell come
   * before them and are checked for every route). A label is the control's `aria-label`, else the
   * text of its `<label>`, else its visible text (see e2e/support/keyboard.ts). Leave it out to
   * check only the generic rules (everything reachable, in DOM order, visible focus ring, no
   * positive tabindex).
   */
  readonly mainTabOrder?: readonly string[];
  /**
   * The labels of the required inputs of the page's form (UX spec 4.5 R-1: each exposes
   * `aria-required="true"`). Leave it out for a page without a form.
   */
  readonly requiredFields?: readonly string[];
  /** The form has no optional field, so it states "All fields are required." once (UX 4.5 R-1). */
  readonly allFieldsRequired?: boolean;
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
  {
    name: "Register",
    path: "/register",
    auth: false,
    mainTabOrder: [
      "User ID",
      "Email",
      "Date of birth",
      "Password",
      "Show password",
      "Create account",
      "Log in",
    ],
    requiredFields: ["User ID", "Email", "Date of birth", "Password"],
    allFieldsRequired: true,
  },
  {
    name: "Log in",
    path: "/login",
    auth: false,
    mainTabOrder: ["User ID or email", "Password", "Show password", "Log in", "Create an account"],
    requiredFields: ["User ID or email", "Password"],
    allFieldsRequired: true,
  },
  // The phone bottom bar's last tab; it lists Log out only (NUT-18 AC-7) and shows at every width.
  { name: "More", path: "/more", auth: true, mainTabOrder: ["Log out"] },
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
    } else if (status >= 300 && status < 400) {
      problems.push(
        `${route.name}: status ${String(status)} can never be seen (the browser follows redirects); use finalPath`,
      );
    }
    if (route.finalPath !== undefined && !route.finalPath.startsWith("/")) {
      problems.push(`${route.name}: finalPath must start with "/"`);
    }
    const required = route.requiredFields ?? [];
    if (
      required.some((label) => label.trim() === "") ||
      new Set(required).size !== required.length
    ) {
      problems.push(`${route.name}: requiredFields must be non-empty and unique`);
    }
    if (route.allFieldsRequired === true && required.length === 0) {
      problems.push(`${route.name}: allFieldsRequired needs requiredFields`);
    }
  }
  return problems;
}
