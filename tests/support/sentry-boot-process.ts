import ts from "typescript";
import { declares, isAssignedTo } from "./sentry-boot-names";
import { REASON, RULE, T4_V1023, formatProblem, withReason } from "./sentry-contract-core";
import { descendants, lineOf } from "./sentry-source";

// Rule T4, "`process` is the Node.js global" (architecture section 8 "Sentry contract" T4, v1.0.23,
// C83 (2), SEC-02 = QLT-02). The runtime guard reads `process.env.NEXT_RUNTIME` and the catch of the
// `getEnv()` check ends in `process.exit(...)`; both prove something only when `process` is the Node.js
// global. So a boot module fails if it declares or binds the name anywhere in the file, at any scope,
// whether or not the binding reaches the guard or the catch, and even beside a valid guard, check and
// import: a variable, parameter, catch variable, function, class, import, destructured name, enum or
// namespace, or an assignment that rebinds the name (`process = ...`, `({ process } = ...)`,
// `globalThis.process = ...`). A type alias or interface binds no value and is left alone. This check
// runs before the guard and `getEnv()` checks, so each case fails with its own reason. Test-only code.

const NAME = "process";
/** The object whose `process` member is the global itself: `globalThis`, and Node.js's `global` alias. */
const GLOBAL_OBJECTS: ReadonlySet<string> = new Set(["globalThis", "global"]);

/** `globalThis.process` or `globalThis["process"]` (also `global`), as an expression. */
function isGlobalMember(node: ts.Node): boolean {
  const member = ts.isPropertyAccessExpression(node)
    ? node.name.text
    : ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)
      ? node.argumentExpression.text
      : undefined;
  const target =
    ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)
      ? node.expression
      : undefined;
  return (
    member === NAME &&
    target !== undefined &&
    ts.isIdentifier(target) &&
    GLOBAL_OBJECTS.has(target.text)
  );
}

/** The nodes in `tree` that declare or rebind the name `process`. */
function bindings(tree: ts.SourceFile): ts.Node[] {
  return [...descendants(tree)].filter((node) =>
    ts.isIdentifier(node)
      ? node.text === NAME && (declares(node) || isAssignedTo(node))
      : isGlobalMember(node) && isAssignedTo(node),
  );
}

const DETAIL = withReason(
  REASON.process,
  `a boot module must not declare or bind the name process (variable, parameter, function, class, import, destructuring, enum, namespace, or an assignment such as process = ... or globalThis.process = ...): process must be the Node.js global for the runtime guard and process.exit(...) to prove anything (${T4_V1023}, process is the Node.js global)`,
);

/** T4: one problem per binding of the name `process` in the boot module `tree`, naming its line. */
export function processProblems(path: string, tree: ts.SourceFile): string[] {
  return bindings(tree).map((node) => formatProblem(RULE.init, path, DETAIL, lineOf(tree, node)));
}
