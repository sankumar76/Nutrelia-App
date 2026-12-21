import ts from "typescript";

// Where a name is declared or rebound in a boot module (architecture section 8 "Sentry contract" T4:
// the `getEnv()` check, "getEnv is bound from @/server/config/env", and v1.0.23 "`process` is the
// Node.js global"). Shared by sentry-boot-env.ts and sentry-boot-process.ts. Test-only code.

/**
 * True when `identifier` is the name that a declaration of any kind introduces (not a property or a use).
 * Complexity over 10 is deliberate (STD-06): the allow-list is one flat `||` clause per declaration kind, so a
 * dropped kind shows in review as a missing line; splitting it would hide the list.
 */
export function declares(identifier: ts.Identifier): boolean {
  const parent = identifier.parent;
  return (
    (ts.isFunctionDeclaration(parent) ||
      ts.isFunctionExpression(parent) ||
      ts.isClassDeclaration(parent) ||
      ts.isClassExpression(parent) ||
      ts.isVariableDeclaration(parent) ||
      ts.isParameter(parent) ||
      ts.isBindingElement(parent) ||
      ts.isEnumDeclaration(parent) ||
      ts.isModuleDeclaration(parent) ||
      ts.isImportEqualsDeclaration(parent) ||
      ts.isImportClause(parent) ||
      ts.isNamespaceImport(parent) ||
      ts.isImportSpecifier(parent)) &&
    parent.name === identifier
  );
}

/** Syntax that only wraps or collects a written name: a write to the inner node is a write to the whole. */
const PASS_THROUGH: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.ParenthesizedExpression,
  ts.SyntaxKind.NonNullExpression,
  ts.SyntaxKind.AsExpression,
  ts.SyntaxKind.SatisfiesExpression,
  ts.SyntaxKind.TypeAssertionExpression,
  ts.SyntaxKind.ArrayLiteralExpression,
  ts.SyntaxKind.ObjectLiteralExpression,
  ts.SyntaxKind.SpreadElement,
  ts.SyntaxKind.SpreadAssignment,
]);

const ASSIGNMENTS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.EqualsToken,
  ts.SyntaxKind.PlusEqualsToken,
  ts.SyntaxKind.MinusEqualsToken,
  ts.SyntaxKind.AsteriskEqualsToken,
  ts.SyntaxKind.AsteriskAsteriskEqualsToken,
  ts.SyntaxKind.SlashEqualsToken,
  ts.SyntaxKind.PercentEqualsToken,
  ts.SyntaxKind.LessThanLessThanEqualsToken,
  ts.SyntaxKind.GreaterThanGreaterThanEqualsToken,
  ts.SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken,
  ts.SyntaxKind.AmpersandEqualsToken,
  ts.SyntaxKind.BarEqualsToken,
  ts.SyntaxKind.CaretEqualsToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

/** The node that holds `node` as a value being written: a pattern element climbs to its pattern. */
function writtenThrough(node: ts.Node): ts.Node | undefined {
  const parent = node.parent;
  const passesThrough =
    PASS_THROUGH.has(parent.kind) ||
    (ts.isShorthandPropertyAssignment(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.initializer === node);
  return passesThrough ? parent : undefined;
}

/**
 * True when `node` (an identifier, or a member access such as `globalThis.process`) is written to: the
 * left side of an assignment or compound assignment, an element of a destructuring assignment
 * (`({ x } = y)`, `[x] = y`, `[x = 1] = y`), the target of `for (x of y)` or of `x++`.
 */
export function isAssignedTo(node: ts.Node): boolean {
  let current: ts.Node | undefined = node;
  while (current !== undefined) {
    const parent: ts.Node = current.parent;
    if (ts.isBinaryExpression(parent) && parent.left === current) {
      return ASSIGNMENTS.has(parent.operatorToken.kind);
    }
    if (ts.isForInStatement(parent) || ts.isForOfStatement(parent)) {
      return parent.initializer === current;
    }
    if (ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) {
      return (
        parent.operator === ts.SyntaxKind.PlusPlusToken ||
        parent.operator === ts.SyntaxKind.MinusMinusToken
      );
    }
    current = writtenThrough(current);
  }
  return false;
}
