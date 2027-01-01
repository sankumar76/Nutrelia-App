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
      "I agree to how Nutrelia uses my data.",
      "privacy notice",
      "Create account",
      "Log in",
    ],
    requiredFields: [
      "User ID",
      "Email",
      "Date of birth",
      "Password",
      "I agree to how Nutrelia uses my data.",
    ],
    allFieldsRequired: true,
  },
  // The privacy notice (NUT-119, SCR-32): public, and the same signed in or out. A guest also gets
  // the two links at the end.
  {
    name: "Privacy notice",
    path: "/privacy",
    auth: false,
    mainTabOrder: [
      "What this notice covers",
      "The data we hold",
      "Why we use it",
      "Who handles it for us",
      "Where it is stored",
      "How long we keep it",
      "Cookies",
      "Your choices",
      "Contact",
      "Create an account",
      "Log in",
    ],
  },
  {
    name: "Log in",
    path: "/login",
    auth: false,
    mainTabOrder: ["User ID or email", "Password", "Show password", "Log in", "Create an account"],
    requiredFields: ["User ID or email", "Password"],
    allFieldsRequired: true,
  },
  // Opened without a token, so it asks for an address (NUT-117).
  {
    name: "Send a new link",
    path: "/verify-email",
    auth: false,
    mainTabOrder: ["Email", "Send me a new link", "Log in"],
    requiredFields: ["Email"],
    allFieldsRequired: true,
  },
  // The phone bottom bar's last tab; it lists Log out only (NUT-18 AC-7) and shows at every width.
  { name: "More", path: "/more", auth: true, mainTabOrder: ["Log out"] },
];

type RouteRule = (route: RouteEntry) => string[];

const nameProblems: RouteRule = (route) =>
  route.name.trim() === "" ? [`${route.path}: empty name`] : [];

const pathProblems: RouteRule = (route) =>
  !route.path.startsWith("/") || route.path.includes("?") || route.path.includes("#")
    ? [`${route.name}: path must start with "/" and carry no query or hash`]
    : [];

const statusProblems: RouteRule = (route) => {
  const status = route.status ?? 200;
  if (!Number.isInteger(status) || status < 200 || status > 599) {
    return [`${route.name}: status ${String(status)} is not an HTTP status`];
  }
  return status >= 300 && status < 400
    ? [
        `${route.name}: status ${String(status)} can never be seen (the browser follows redirects); use finalPath`,
      ]
    : [];
};

const finalPathProblems: RouteRule = (route) =>
  route.finalPath !== undefined && !route.finalPath.startsWith("/")
    ? [`${route.name}: finalPath must start with "/"`]
    : [];

const requiredFieldsProblems: RouteRule = (route) => {
  const required = route.requiredFields ?? [];
  const problems: string[] = [];
  if (required.some((label) => label.trim() === "") || new Set(required).size !== required.length) {
    problems.push(`${route.name}: requiredFields must be non-empty and unique`);
  }
  if (route.allFieldsRequired === true && required.length === 0) {
    problems.push(`${route.name}: allFieldsRequired needs requiredFields`);
  }
  return problems;
};

/** One rule, one problem list: each can be tested on its own, and a new rule is one more entry. */
const ROW_RULES: readonly RouteRule[] = [
  nameProblems,
  pathProblems,
  statusProblems,
  finalPathProblems,
  requiredFieldsProblems,
];

/** The first repeat of each value, in order: `duplicate <kind>: <value>`. */
function duplicates(kind: string, values: readonly string[]): string[] {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const value of values) {
    if (seen.has(value)) problems.push(`duplicate ${kind}: ${value}`);
    seen.add(value);
  }
  return problems;
}

/** Problems that would make the registry lie: empty, duplicate or malformed rows. */
export function registryProblems(routes: readonly RouteEntry[]): string[] {
  return [
    ...(routes.length === 0 ? ["the registry is empty"] : []),
    ...routes.flatMap((route) => ROW_RULES.flatMap((rule) => rule(route))),
    ...duplicates(
      "name",
      routes.map((route) => route.name),
    ),
    ...duplicates(
      "path",
      routes.map((route) => route.path),
    ),
  ];
}
