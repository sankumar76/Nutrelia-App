import ts from "typescript";
import {
  INIT_FILE,
  INSTRUMENTATION_FILE,
  NODE_BOOT_FILE,
  REASON,
  RULE,
  T4_V1021,
  formatProblem,
  withReason,
  type ScannedFile,
} from "./sentry-contract-core";
import { envCheckProblem } from "./sentry-boot-env";
import { guardedForNode } from "./sentry-boot-guard";
import { processProblems } from "./sentry-boot-process";
import { referencesTo } from "./sentry-init";
import { descendants, lineOf, type ModuleReference } from "./sentry-source";

// Rule T4, the part about how the init file is reached (architecture section 8 "Sentry contract", S2
// and S6): by the one boot module, through a dynamic `import()` inside the boot function, after the
// runtime guard (sentry-boot-guard.ts) and the environment check (sentry-boot-env.ts). A static import
// runs `init` at module load, before the S6 check can refuse a hostile environment. Once
// src/instrumentation-node.ts exists it is the boot module (SEC-R2-02): register() reaches it only by a
// guarded dynamic import(), its boot function holds the check and the import, and nothing runs that
// function at module load. Test-only code.

const REGISTER = "register";
const NODE_BOOT_FUNCTION = "registerNode";

interface Boot {
  /** The one module that may reach the init file. */
  readonly module: string;
  /** The function in it that does. */
  readonly func: string;
  /** Whether that function needs its own runtime guard (the node module is guarded by register()). */
  readonly guarded: boolean;
}

const PLAIN_BOOT: Boot = { module: INSTRUMENTATION_FILE, func: REGISTER, guarded: true };
const NODE_BOOT: Boot = { module: NODE_BOOT_FILE, func: NODE_BOOT_FUNCTION, guarded: false };

function functionName(fn: ts.Node): string | undefined {
  if (ts.isFunctionDeclaration(fn)) return fn.name?.text;
  const holder = fn.parent;
  return ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name)
    ? holder.name.text
    : undefined;
}

function insideCatch(node: ts.Node, fn: ts.Node): boolean {
  const found = ts.findAncestor(node, (item) => item === fn || ts.isCatchClause(item));
  return found !== undefined && found !== fn;
}

type Placed = { readonly fn: ts.Node } | { readonly problem: string };

/** The function that holds the dynamic import() `reference`, or why it is not in the right place. */
function placedIn(reference: ModuleReference, func: string): Placed {
  if (reference.kind !== "dynamic-import") {
    return {
      problem: withReason(
        REASON.static,
        "a static import, re-export or require runs init at module load, before the environment check; use a dynamic import() inside the boot function",
      ),
    };
  }
  const fn = ts.findAncestor(reference.node.parent, ts.isFunctionLike);
  const where =
    fn === undefined
      ? "the dynamic import() must be inside the boot function"
      : insideCatch(reference.node, fn)
        ? "the dynamic import() must not be in a catch clause"
        : functionName(fn) === func
          ? undefined
          : `the dynamic import() must be inside ${func}()`;
  if (fn === undefined || where !== undefined) {
    return { problem: withReason(REASON.placement, where ?? "") };
  }
  return { fn };
}

function guardProblem(node: ts.Node, fn: ts.Node): string | undefined {
  if (guardedForNode(node, fn)) return undefined;
  return withReason(
    REASON.guard,
    `the dynamic import() must be guarded for the Node.js runtime: inside if (process.env.NEXT_RUNTIME === "nodejs") { ... }, or after if (process.env.NEXT_RUNTIME !== "nodejs") return; directly in the body of ${REGISTER}(); any other shape fails (${T4_V1021}, Runtime guard shapes)`,
  );
}

/** Why `reference`, in the boot module, is not an acceptable way to reach the init file; undefined when it is. */
function badReference(reference: ModuleReference, boot: Boot): string | undefined {
  const placed = placedIn(reference, boot.func);
  if ("problem" in placed) return placed.problem;
  const guard = boot.guarded ? guardProblem(reference.node, placed.fn) : undefined;
  return guard ?? envCheckProblem(reference.node, placed.fn);
}

/** Why a module that is not the boot module may not reach the init file. */
function notBootModule(path: string, boot: Boot): string {
  return withReason(
    REASON.notBoot,
    `${path} is not a boot module (only ${boot.module} is), so it may not import ${INIT_FILE} (${T4_V1021}, SEC-R2-02)`,
  );
}

/** One problem per reference of `entry` to `target` that `judge` refuses, after the `process` rule. */
function referenceProblems(
  entry: ScannedFile,
  target: string,
  isAllowedModule: boolean,
  judge: (reference: ModuleReference) => string | undefined,
): string[] {
  const path = entry.file.path;
  const references = referencesTo(path, entry.modules, target);
  const bindingProblems =
    isAllowedModule && references.length > 0 ? processProblems(path, entry.tree) : [];
  if (bindingProblems.length > 0) return bindingProblems;
  return references.flatMap((reference) => {
    const reason = judge(reference);
    const line = lineOf(entry.tree, reference.node);
    return reason === undefined ? [] : [formatProblem(RULE.init, path, reason, line)];
  });
}

/** The node module is reached only by register()'s guarded dynamic import() (SEC-R2-02). */
function nodeModuleProblems(entry: ScannedFile): string[] {
  const isInstrumentation = entry.file.path === INSTRUMENTATION_FILE;
  return referenceProblems(entry, NODE_BOOT_FILE, isInstrumentation, (reference) => {
    if (!isInstrumentation) {
      return withReason(
        REASON.notBoot,
        `${NODE_BOOT_FILE} may be imported only by ${INSTRUMENTATION_FILE} (${T4_V1021}, SEC-R2-02)`,
      );
    }
    const placed = placedIn(reference, REGISTER);
    return "problem" in placed ? placed.problem : guardProblem(reference.node, placed.fn);
  });
}

/** The node module does not run its boot function at module load (SEC-R2-02). */
function topLevelCallProblems(entry: ScannedFile): string[] {
  if (entry.file.path !== NODE_BOOT_FILE) return [];
  return [...descendants(entry.tree)]
    .filter(
      (node) =>
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === NODE_BOOT_FUNCTION &&
        ts.findAncestor(node.parent, ts.isFunctionLike) === undefined,
    )
    .map((node) =>
      formatProblem(
        RULE.init,
        NODE_BOOT_FILE,
        withReason(
          REASON.placement,
          `${NODE_BOOT_FUNCTION}() must not be called at module level (${T4_V1021}, SEC-R2-02)`,
        ),
        lineOf(entry.tree, node),
      ),
    );
}

/**
 * T4: only the boot module reaches the init file, and in the right way. A boot module that binds the name
 * `process` fails on that alone, first (v1.0.23, C83 (2)): its guard and its `process.exit(...)` prove nothing.
 * `hasNodeBoot` says whether src/instrumentation-node.ts exists in the repository.
 */
export function importerProblems(
  scanned: ReadonlyArray<ScannedFile>,
  hasNodeBoot: boolean,
): string[] {
  const boot = hasNodeBoot ? NODE_BOOT : PLAIN_BOOT;
  return scanned.flatMap((entry) => {
    const isBootModule = entry.file.path === boot.module;
    const initProblems = referenceProblems(entry, INIT_FILE, isBootModule, (reference) =>
      isBootModule ? badReference(reference, boot) : notBootModule(entry.file.path, boot),
    );
    return hasNodeBoot
      ? [...initProblems, ...nodeModuleProblems(entry), ...topLevelCallProblems(entry)]
      : initProblems;
  });
}
