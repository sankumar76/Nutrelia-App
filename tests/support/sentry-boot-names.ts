import ts from "typescript";

// Where a name is declared or rebound in a boot module (architecture section 8 "Sentry contract" T4:
// the `getEnv()` check, "getEnv is bound from @/server/config/env", and v1.0.23 "`process` is the
// Node.js global"). Shared by sentry-boot-env.ts and sentry-boot-process.ts. Test-only code.

/** True when `identifier` is the name that a declaration of any kind introduces (not a property or a use). */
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
    ts.isParenthesizedExpression(parent) ||
    ts.isNonNullExpression(parent) ||
    ts.isAsExpression(parent) ||
    ts.isSatisfiesExpression(parent) ||
    ts.isArrayLiteralExpression(parent) ||
    ts.isObjectLiteralExpression(parent) ||
    ts.isSpreadElement(parent) ||
    ts.isSpreadAssignment(parent) ||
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
  for (let current: ts.Node | undefined = node; current !== undefined;) {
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
