import ts from "typescript";
import { unwrap } from "./sentry-source";

// Rule T4, the runtime guard of the boot function (architecture section 8 "Sentry contract" T4,
// "Runtime guard shapes", v1.0.21, QLT-R2-01). Two shapes are accepted and every other fails closed:
//   (a) `if (R === "nodejs") { ... import ... }` (or `==`, operands either way), the import in the then-block;
//   (b) an earlier statement directly in the boot function's body, `if (R !== "nodejs") return;` (or
//       `!=`, operands either way), with no `else` and a then-branch that is only a bare `return`.
// `R` is `process.env.NEXT_RUNTIME` or `process.env["NEXT_RUNTIME"]`, never a variable or a destructured
// name, and the other operand is exactly the literal "nodejs". Test-only code.

const RUNTIME_VARIABLE = "NEXT_RUNTIME";
const NODE_RUNTIME = "nodejs";

const EQUALS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
]);
const DIFFERS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
]);

function isProcessEnv(node: ts.Expression): boolean {
  return (
    ts.isPropertyAccessExpression(node) &&
    node.questionDotToken === undefined &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === "process" &&
    node.name.text === "env"
  );
}

/** Exactly `process.env.NEXT_RUNTIME` or `process.env["NEXT_RUNTIME"]`: no `?.`, `!`, parentheses or alias. */
function isRuntimeRead(node: ts.Expression): boolean {
  if (ts.isPropertyAccessExpression(node)) {
    return (
      node.questionDotToken === undefined &&
      node.name.text === RUNTIME_VARIABLE &&
      isProcessEnv(node.expression)
    );
  }
  return (
    ts.isElementAccessExpression(node) &&
    node.questionDotToken === undefined &&
    ts.isStringLiteral(node.argumentExpression) &&
    node.argumentExpression.text === RUNTIME_VARIABLE &&
    isProcessEnv(node.expression)
  );
}

function isNodeLiteral(node: ts.Expression): boolean {
  return ts.isStringLiteral(node) && node.text === NODE_RUNTIME;
}

/** `R <operator> "nodejs"` in either operand order; parentheses around the whole condition are fine. */
function comparesRuntime(condition: ts.Expression, operators: ReadonlySet<ts.SyntaxKind>): boolean {
  const check = unwrap(condition);
  if (!ts.isBinaryExpression(check) || !operators.has(check.operatorToken.kind)) return false;
  return (
    (isRuntimeRead(check.left) && isNodeLiteral(check.right)) ||
    (isNodeLiteral(check.left) && isRuntimeRead(check.right))
  );
}

function isBareReturn(statement: ts.Statement): boolean {
  return ts.isReturnStatement(statement) && statement.expression === undefined;
}

function returnsOnly(statement: ts.Statement): boolean {
  if (ts.isBlock(statement)) {
    const [only, ...rest] = statement.statements;
    return only !== undefined && rest.length === 0 && isBareReturn(only);
  }
  return isBareReturn(statement);
}

/** Shape (b): `if (R !== "nodejs") return;` with no `else`. */
function isEarlyReturn(statement: ts.Statement): boolean {
  return (
    ts.isIfStatement(statement) &&
    statement.elseStatement === undefined &&
    comparesRuntime(statement.expression, DIFFERS) &&
    returnsOnly(statement.thenStatement)
  );
}

function bodyOf(fn: ts.Node): ts.ConciseBody | undefined {
  return ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn) || ts.isArrowFunction(fn)
    ? fn.body
    : undefined;
}

/** Shape (a): the reference is in the then-branch of an `R === "nodejs"` test inside `fn`. */
function insideNodeBranch(reference: ts.Node, fn: ts.Node): boolean {
  for (let node = reference; node !== fn; node = node.parent) {
    const parent = node.parent;
    if (
      ts.isIfStatement(parent) &&
      parent.thenStatement === node &&
      comparesRuntime(parent.expression, EQUALS)
    ) {
      return true;
    }
  }
  return false;
}

/** Shape (b): a statement before the one that holds the reference, directly in the function body. */
function afterEarlyReturn(reference: ts.Node, fn: ts.Node): boolean {
  const body = bodyOf(fn);
  if (body === undefined || !ts.isBlock(body)) return false;
  const statement = ts.findAncestor(reference, (node) => node.parent === body);
  if (statement === undefined) return false;
  const index = body.statements.findIndex((item) => item === statement);
  return body.statements.slice(0, index).some(isEarlyReturn);
}

/** True when `reference` (inside `fn`) can only run on the Node.js runtime, by one of the two shapes. */
export function guardedForNode(reference: ts.Node, fn: ts.Node): boolean {
  return insideNodeBranch(reference, fn) || afterEarlyReturn(reference, fn);
}
