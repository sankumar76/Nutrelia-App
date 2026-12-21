import ts from "typescript";
import { declares, isAssignedTo } from "./sentry-boot-names";
import { REASON, T4_V1021, T4_V1023, withReason } from "./sentry-contract-core";
import { descendants, unwrap } from "./sentry-source";

// Rule T4, the `getEnv()` check of the boot function (architecture section 8 "Sentry contract" T4,
// "The `getEnv()` check", v1.0.21, QLT-R2-02 = SEC-R2-01). The import of the init file must come after a
// statement that always runs and whose refusal always stops the import:
//   - the call is a statement of its own: `getEnv();`, `await getEnv();` or `const <name> = getEnv();`;
//   - it sits in a block that encloses the import's statement, earlier in that block, with no function
//     boundary, `if`, `switch`, conditional expression, `&&`, `||`, `??` or loop between the two;
//   - it may sit in the `try` block of a `try` statement in such a block only if the `catch` cannot fall
//     through (its last statement is `throw ...;` or `process.exit(...);`, and it holds no `return`,
//     `break` or `continue`) and a `finally` does not jump;
//   - `getEnv` is bound from `@/server/config/env`: a static named import, or destructured from
//     `await import("@/server/config/env")`. Any other binding named `getEnv` fails;
//   - (v1.0.23, C83 (1)) the destructuring is a plain `const`: `let`, `var`, `using` and `await using` fail,
//     and so does any assignment to `getEnv` (`getEnv = ...`, `({ getEnv } = ...)`, `[getEnv] = ...`).
// A `try` without a `catch` is not accepted: fail closed. Test-only code.

const ENV_CHECK = "getEnv";
const ENV_MODULE = "@/server/config/env";

const SHORT_CIRCUIT: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

/** A node that can skip, repeat or defer what is inside it, so a check outside it proves nothing. */
function isBoundary(node: ts.Node): boolean {
  return (
    ts.isFunctionLike(node) ||
    ts.isIfStatement(node) ||
    ts.isSwitchStatement(node) ||
    ts.isConditionalExpression(node) ||
    ts.isIterationStatement(node, false) ||
    (ts.isBinaryExpression(node) && SHORT_CIRCUIT.has(node.operatorToken.kind))
  );
}

function isGetEnvCall(node: ts.Expression): boolean {
  return (
    ts.isCallExpression(node) &&
    node.questionDotToken === undefined &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === ENV_CHECK
  );
}

/** The call in `getEnv();`, `await getEnv();` or `const <name> = getEnv();`, as a statement of its own. */
function checkCall(statement: ts.Statement): ts.Expression | undefined {
  if (ts.isExpressionStatement(statement)) {
    const call = ts.isAwaitExpression(statement.expression)
      ? statement.expression.expression
      : statement.expression;
    return isGetEnvCall(call) ? call : undefined;
  }
  if (!ts.isVariableStatement(statement)) return undefined;
  const list = statement.declarationList;
  const [only, ...rest] = list.declarations;
  const isConst = (list.flags & ts.NodeFlags.Const) !== 0;
  const init = only?.initializer;
  return isConst &&
    rest.length === 0 &&
    only !== undefined &&
    ts.isIdentifier(only.name) &&
    init !== undefined &&
    isGetEnvCall(init)
    ? init
    : undefined;
}

/** True when `node` holds a `return`, `break` or `continue` that is not inside a nested function. */
function jumps(node: ts.Node): boolean {
  if (ts.isReturnStatement(node) || ts.isBreakOrContinueStatement(node)) return true;
  if (ts.isFunctionLike(node)) return false;
  return ts.forEachChild(node, (child) => jumps(child) || undefined) === true;
}

function isProcessExit(statement: ts.Statement): boolean {
  if (!ts.isExpressionStatement(statement) || !ts.isCallExpression(statement.expression)) {
    return false;
  }
  const callee = statement.expression.expression;
  return (
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === "process" &&
    callee.name.text === "exit"
  );
}

/** The catch ends in `throw` or `process.exit(...)` and never leaves its block by return, break or continue. */
function catchCannotFallThrough(clause: ts.CatchClause | undefined): boolean {
  const last = clause?.block.statements.at(-1);
  return (
    clause !== undefined &&
    last !== undefined &&
    (ts.isThrowStatement(last) || isProcessExit(last)) &&
    !jumps(clause.block)
  );
}

/** The check call that `statement` guarantees ran before anything after it, or undefined. */
function guaranteedCheck(statement: ts.Statement): ts.Expression | undefined {
  const own = checkCall(statement);
  if (own !== undefined || !ts.isTryStatement(statement)) return own;
  if (!catchCannotFallThrough(statement.catchClause)) return undefined;
  if (statement.finallyBlock !== undefined && jumps(statement.finallyBlock)) return undefined;
  for (const inner of statement.tryBlock.statements) {
    const found = guaranteedCheck(inner);
    if (found !== undefined) return found;
  }
  return undefined;
}

// The binding of `getEnv`. Every declaration of that name in the file must be one of the two allowed
// forms, and one of them must reach the call: a local function, a parameter or another binding of the
// name anywhere in the file fails closed, even beside a valid import.

type Reach = (call: ts.Node) => boolean;

function importsEnvModule(initializer: ts.Expression | undefined): boolean {
  const value = initializer === undefined ? undefined : unwrap(initializer);
  if (value === undefined || !ts.isAwaitExpression(value)) return false;
  const call = unwrap(value.expression);
  const [specifier] = ts.isCallExpression(call) ? call.arguments : [];
  return (
    ts.isCallExpression(call) &&
    call.expression.kind === ts.SyntaxKind.ImportKeyword &&
    call.arguments.length === 1 &&
    specifier !== undefined &&
    ts.isStringLiteral(specifier) &&
    specifier.text === ENV_MODULE
  );
}

/** `import { getEnv } from "@/server/config/env"`: module scope, so it reaches every call. */
function namedImport(specifier: ts.ImportSpecifier): Reach | undefined {
  const clause = specifier.parent.parent;
  const source = clause.parent.moduleSpecifier;
  return !specifier.isTypeOnly &&
    clause.phaseModifier === undefined &&
    ts.isStringLiteral(source) &&
    source.text === ENV_MODULE &&
    (specifier.propertyName ?? specifier.name).text === ENV_CHECK
    ? () => true
    : undefined;
}

/** True when the declaration list is exactly `const` (not `let`, `var`, `using` or `await using`; v1.0.23, C83 (1)). */
function isPlainConst(list: ts.VariableDeclarationList): boolean {
  const others = ts.NodeFlags.BlockScoped & ~ts.NodeFlags.Const;
  return (list.flags & ts.NodeFlags.Const) !== 0 && (list.flags & others) === 0;
}

/**
 * `const { getEnv } = await import("@/server/config/env")`: reaches calls after it in the same or an inner block.
 * Complexity over 10 is deliberate (STD-06): the shape is a flat fail-closed allow-list, one `||` clause per
 * requirement, so a dropped requirement shows in review as a missing line; splitting it would hide the list.
 */
function destructuring(element: ts.BindingElement): Reach | undefined {
  const pattern = element.parent;
  const declaration = pattern.parent;
  const key = element.propertyName ?? element.name;
  const statement = declaration.parent.parent;
  if (
    !ts.isObjectBindingPattern(pattern) ||
    !ts.isVariableDeclaration(declaration) ||
    !ts.isVariableDeclarationList(declaration.parent) ||
    !isPlainConst(declaration.parent) ||
    !ts.isVariableStatement(statement) ||
    element.dotDotDotToken !== undefined ||
    element.initializer !== undefined ||
    !(ts.isIdentifier(key) || ts.isStringLiteral(key)) ||
    key.text !== ENV_CHECK ||
    !importsEnvModule(declaration.initializer)
  ) {
    return undefined;
  }
  const scope = statement.parent;
  return (call) =>
    declaration.end <= call.getStart() &&
    ts.findAncestor(call, (ancestor) => ancestor === scope) !== undefined;
}

function allowedBinding(identifier: ts.Identifier): Reach | undefined {
  const parent = identifier.parent;
  if (ts.isImportSpecifier(parent)) return namedImport(parent);
  return ts.isBindingElement(parent) ? destructuring(parent) : undefined;
}

function isBoundFromEnvModule(call: ts.Node): boolean {
  const reaches: Reach[] = [];
  for (const node of descendants(call.getSourceFile())) {
    if (!ts.isIdentifier(node) || node.text !== ENV_CHECK) continue;
    // An assignment to the name rebinds it, whatever it was declared with (v1.0.23, C83 (1)).
    if (isAssignedTo(node)) return false;
    if (!declares(node)) continue;
    const reach = allowedBinding(node);
    if (reach === undefined) return false;
    reaches.push(reach);
  }
  return reaches.some((reach) => reach(call));
}

const MISSING = withReason(
  REASON.missing,
  `the dynamic import() must come after a statement that always runs getEnv(): getEnv();, await getEnv(); or const x = getEnv(); in this block or an enclosing one, with no function, if, switch, conditional, &&, ||, ??, or loop between, and any try around it needs a catch that ends in throw or process.exit(...) (${T4_V1021}, The getEnv() check)`,
);
const UNBOUND = withReason(
  REASON.unbound,
  `getEnv must be bound from ${ENV_MODULE}, by a named import or destructured with const from await import("${ENV_MODULE}"); a local function, parameter, let, var or any other binding named getEnv, and any assignment to it, fails (${T4_V1021}, The getEnv() check; the plain const rule is ${T4_V1023}, The destructuring is a plain const)`,
);

/**
 * Why the check that precedes `reference` (inside the boot function `fn`) is not acceptable; undefined
 * when it is.
 */
export function envCheckProblem(reference: ts.Node, fn: ts.Node): string | undefined {
  let crossed = false;
  for (let node = reference; node !== fn; node = node.parent) {
    crossed ||= isBoundary(node);
    const parent = node.parent;
    if (crossed || !ts.isBlock(parent)) continue;
    const index = parent.statements.findIndex((item) => item === node);
    for (const earlier of parent.statements.slice(0, index)) {
      const call = guaranteedCheck(earlier);
      if (call !== undefined) return isBoundFromEnvModule(call) ? undefined : UNBOUND;
    }
  }
  return MISSING;
}
