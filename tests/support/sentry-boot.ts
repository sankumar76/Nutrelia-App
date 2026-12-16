import ts from "typescript";
import {
  BOOT_MODULES,
  INIT_FILE,
  INSTRUMENTATION_FILE,
  RULE,
  formatProblem,
  type ScannedFile,
} from "./sentry-contract-core";
import { referencesTo } from "./sentry-init";
import { descendants, lineOf, unwrap, type ModuleReference } from "./sentry-source";

// Rule T4, the part about how the init file is reached (architecture section 8 "Sentry contract",
// S2 and S6): by one boot module, through a dynamic `import()` inside the boot function, after the
// runtime guard and the environment check. A static import runs `init` at module load, before the
// S6 check can refuse a hostile environment. Test-only code.

const BOOT_FUNCTION = "register";
const RUNTIME_VARIABLE = "NEXT_RUNTIME";
const NODE_RUNTIME = "nodejs";
const ENV_CHECK = "getEnv";

function functionName(fn: ts.Node): string | undefined {
  if (ts.isFunctionDeclaration(fn)) return fn.name?.text;
  const holder = fn.parent;
  return ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name)
    ? holder.name.text
    : undefined;
}

function mentionsRuntime(node: ts.Node): boolean {
  return [node, ...descendants(node)].some(
    (item) => ts.isIdentifier(item) && item.text === RUNTIME_VARIABLE,
  );
}

/** `process.env.NEXT_RUNTIME === "nodejs"`, in either order. */
function isNodeRuntimeCheck(expression: ts.Expression): boolean {
  const check = unwrap(expression);
  if (!ts.isBinaryExpression(check)) return false;
  const operator = check.operatorToken.kind;
  const sides = [check.left, check.right];
  return (
    (operator === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      operator === ts.SyntaxKind.EqualsEqualsToken) &&
    sides.some(mentionsRuntime) &&
    sides.some((side) => ts.isStringLiteralLike(side) && side.text === NODE_RUNTIME)
  );
}

function insideNodeBranch(reference: ts.Node, fn: ts.Node): boolean {
  for (let node = reference; node !== fn; node = node.parent) {
    const parent = node.parent;
    if (ts.isIfStatement(parent) && parent.thenStatement === node) {
      if (isNodeRuntimeCheck(parent.expression)) return true;
    }
  }
  return false;
}

function insideCatch(node: ts.Node, fn: ts.Node): boolean {
  const found = ts.findAncestor(node, (item) => item === fn || ts.isCatchClause(item));
  return found !== undefined && found !== fn;
}

function calledBefore(fn: ts.Node, reference: ts.Node): boolean {
  return [...descendants(fn)].some(
    (node) =>
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === ENV_CHECK &&
      node.end <= reference.getStart() &&
      !insideCatch(node, fn),
  );
}

/** Why `reference` is not an acceptable way to reach the init file; undefined when it is. */
function badReference(path: string, reference: ModuleReference): string | undefined {
  if (reference.kind !== "dynamic-import") {
    return "a static import, re-export or require runs init at module load, before the environment check; use a dynamic import() inside the boot function";
  }
  const fn = ts.findAncestor(reference.node.parent, ts.isFunctionLike);
  if (fn === undefined) return "the dynamic import() must be inside the boot function";
  if (insideCatch(reference.node, fn)) return "the dynamic import() must not be in a catch clause";
  if (path !== INSTRUMENTATION_FILE) return undefined;
  if (functionName(fn) !== BOOT_FUNCTION) {
    return `the dynamic import() must be inside ${BOOT_FUNCTION}()`;
  }
  if (!insideNodeBranch(reference.node, fn)) {
    return `the dynamic import() must be in the ${RUNTIME_VARIABLE} === "${NODE_RUNTIME}" branch`;
  }
  return calledBefore(fn, reference.node)
    ? undefined
    : `the dynamic import() must come after the ${ENV_CHECK}() call`;
}

/** T4: only a boot module reaches the init file, exactly one of them does, and in the right way. */
export function importerProblems(scanned: ReadonlyArray<ScannedFile>): string[] {
  const hits = scanned.flatMap((entry) =>
    referencesTo(entry.file.path, entry.modules, INIT_FILE).map((reference) => ({
      entry,
      reference,
    })),
  );
  const found = new Set<string>();
  const problems = hits.flatMap(({ entry, reference }) => {
    const path = entry.file.path;
    const line = lineOf(entry.tree, reference.node);
    if (!BOOT_MODULES.includes(path)) {
      return [
        formatProblem(
          RULE.init,
          path,
          `${INIT_FILE} may be imported only by ${BOOT_MODULES.join(" or ")}`,
          line,
        ),
      ];
    }
    found.add(path);
    const reason = badReference(path, reference);
    return reason === undefined ? [] : [formatProblem(RULE.init, path, reason, line)];
  });
  const [, ...extra] = [...found];
  return [
    ...problems,
    ...extra.map((path) =>
      formatProblem(RULE.init, path, `${INIT_FILE} is imported by more than one boot module`),
    ),
  ];
}
