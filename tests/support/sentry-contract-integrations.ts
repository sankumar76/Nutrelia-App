import ts from "typescript";
import { INIT_FILE, NEXTJS, RULE, formatProblem, type ScannedFile } from "./sentry-contract-core";
import {
  descendants,
  isBindingOrPropertyName,
  lineOf,
  outermostWrapper,
  propertiesNamed,
} from "./sentry-source";

// The `integrations` key of the Sentry contract tripwire (architecture section 8 "Sentry contract",
// S3 and T5 `integrations`, T7 `httpIntegration`; v1.0.27, NUT-116 SEC-02 = QLT-05). Release-health
// sessions never pass `beforeSend`, so the one init removes both session sources and nothing else:
//
//   integrations: (defaults) => [
//     ...defaults.filter((integration) => integration.name !== "ProcessSession" && integration.name !== "Http"),
//     httpIntegration({ disableIncomingRequestSpans: true, sessions: false }),
//   ],
//
// The shape is checked node by node, so a variable, a block body, an extra element or a changed
// value fails. Test-only code.

const HTTP_INTEGRATION = "httpIntegration";
const REMOVED = ["ProcessSession", "Http"];
const SHAPE =
  'the S3 shape: (defaults) => [...defaults.filter(drop "ProcessSession" and "Http"), httpIntegration({ disableIncomingRequestSpans: true, sessions: false })]';

/** A plain parameter: an identifier, with no default, no `...`, no `?` and no type. */
function plainParameter(parameter: ts.ParameterDeclaration | undefined): string | undefined {
  return parameter !== undefined &&
    ts.isIdentifier(parameter.name) &&
    parameter.initializer === undefined &&
    parameter.dotDotDotToken === undefined &&
    parameter.questionToken === undefined &&
    parameter.type === undefined
    ? parameter.name.text
    : undefined;
}

/** `Q.name !== "<literal>"` (either side), returning the literal. */
function nameComparison(expression: ts.Expression, parameter: string): string | undefined {
  if (
    !ts.isBinaryExpression(expression) ||
    expression.operatorToken.kind !== ts.SyntaxKind.ExclamationEqualsEqualsToken
  ) {
    return undefined;
  }
  const isName = (side: ts.Expression): boolean =>
    ts.isPropertyAccessExpression(side) &&
    side.questionDotToken === undefined &&
    ts.isIdentifier(side.expression) &&
    side.expression.text === parameter &&
    side.name.text === "name";
  const { left, right } = expression;
  if (isName(left) && ts.isStringLiteral(right)) return right.text;
  if (isName(right) && ts.isStringLiteral(left)) return left.text;
  return undefined;
}

/** Element (1): `...P.filter(Q => Q.name !== "ProcessSession" && Q.name !== "Http")`. */
function filterProblem(element: ts.Expression, parameter: string): string | undefined {
  const bad =
    "element 1 must be a spread of P.filter(...) that drops exactly ProcessSession and Http with &&";
  if (!ts.isSpreadElement(element) || !ts.isCallExpression(element.expression)) return bad;
  const call = element.expression;
  const callee = call.expression;
  const [predicate] = call.arguments;
  if (
    !ts.isPropertyAccessExpression(callee) ||
    callee.questionDotToken !== undefined ||
    call.questionDotToken !== undefined ||
    !ts.isIdentifier(callee.expression) ||
    callee.expression.text !== parameter ||
    callee.name.text !== "filter" ||
    call.arguments.length !== 1 ||
    predicate === undefined ||
    !ts.isArrowFunction(predicate) ||
    predicate.parameters.length !== 1
  ) {
    return bad;
  }
  const inner = plainParameter(predicate.parameters[0]);
  const body = predicate.body;
  if (
    inner === undefined ||
    ts.isBlock(body) ||
    !ts.isBinaryExpression(body) ||
    body.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken
  ) {
    return bad;
  }
  const names = [nameComparison(body.left, inner), nameComparison(body.right, inner)];
  const ok =
    names.every((name) => name !== undefined) &&
    [...names].sort().join() === [...REMOVED].sort().join();
  return ok ? undefined : bad;
}

/** Element (2): `httpIntegration({ disableIncomingRequestSpans: true, sessions: false })`. */
function httpCallProblem(element: ts.Expression, entry: ScannedFile): string | undefined {
  const bad =
    "element 2 must be httpIntegration({ disableIncomingRequestSpans: true, sessions: false }) with httpIntegration imported by name from @sentry/nextjs";
  if (!ts.isCallExpression(element) || !ts.isIdentifier(element.expression)) return bad;
  const local = element.expression.text;
  const imported = entry.imports.named.some(
    (name) => name.imported === HTTP_INTEGRATION && name.local === local,
  );
  const [argument] = element.arguments;
  if (!imported || element.arguments.length !== 1 || argument === undefined) return bad;
  if (!ts.isObjectLiteralExpression(argument) || argument.properties.length !== 2) return bad;
  const expected: Record<string, ts.SyntaxKind> = {
    disableIncomingRequestSpans: ts.SyntaxKind.TrueKeyword,
    sessions: ts.SyntaxKind.FalseKeyword,
  };
  const seen = new Set<string>();
  for (const property of argument.properties) {
    if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.name)) return bad;
    const kind = expected[property.name.text];
    if (kind === undefined || property.initializer.kind !== kind) return bad;
    seen.add(property.name.text);
  }
  return seen.size === 2 ? undefined : bad;
}

/** The first way in which the `integrations` value departs from the S3 shape, or undefined. */
function shapeProblem(value: ts.Expression, entry: ScannedFile): string | undefined {
  if (!ts.isArrowFunction(value)) return "the value must be an arrow function";
  const parameter = value.parameters.length === 1 ? plainParameter(value.parameters[0]) : undefined;
  if (parameter === undefined) return "the arrow function needs one plain identifier parameter";
  if (!ts.isArrayLiteralExpression(value.body)) {
    return "the body must be an array literal expression (no block, no return, no variable)";
  }
  const [first, second, ...rest] = value.body.elements;
  if (first === undefined || second === undefined || rest.length > 0) {
    return "the array must have exactly two elements";
  }
  return filterProblem(first, parameter) ?? httpCallProblem(second, entry);
}

/** The `integrations` property of an init argument, when there is exactly one plain assignment. */
export function integrationsProperty(
  options: ts.ObjectLiteralExpression,
): ts.PropertyAssignment | undefined {
  const [property, ...others] = propertiesNamed(options, "integrations");
  return property !== undefined && others.length === 0 && ts.isPropertyAssignment(property)
    ? property
    : undefined;
}

/** T5 `integrations` (S3, v1.0.27): required, once, and exactly the shape above. */
export function integrationsProblems(
  entry: ScannedFile,
  options: ts.ObjectLiteralExpression,
  line: number,
): string[] {
  const property = integrationsProperty(options);
  const detail =
    property === undefined
      ? `every init needs exactly one "integrations" key with ${SHAPE}`
      : shapeProblem(property.initializer, entry);
  return detail === undefined
    ? []
    : [
        formatProblem(
          RULE.dataCollection,
          entry.file.path,
          property === undefined ? detail : `"integrations" must have ${SHAPE}: ${detail}`,
          property === undefined ? line : lineOf(entry.tree, property),
        ),
      ];
}

function httpLocals(entry: ScannedFile): ReadonlySet<string> {
  return new Set(
    entry.imports.named
      .filter((name) => name.imported === HTTP_INTEGRATION)
      .map((name) => name.local),
  );
}

/**
 * T7 (v1.0.27): `httpIntegration` may be imported only by the init file, and there it may appear
 * only as the callee of one direct call (element 2 of the `integrations` shape): no alias, no second
 * call, no other reference.
 */
export function httpIntegrationProblems(entry: ScannedFile): string[] {
  const locals = httpLocals(entry);
  if (locals.size === 0) return [];
  const { file, tree } = entry;
  const first = [...descendants(tree)].find(
    (node) => ts.isIdentifier(node) && locals.has(node.text) && isBindingOrPropertyName(node),
  );
  const importLine = first === undefined ? 1 : lineOf(tree, first);
  const report = (detail: string, line: number): string =>
    formatProblem(RULE.names, file.path, detail, line);
  if (file.path !== INIT_FILE) {
    return [
      report(
        `importing "${HTTP_INTEGRATION}" from ${NEXTJS} is allowed only in ${INIT_FILE} (S3, T7)`,
        importLine,
      ),
    ];
  }
  const uses = [...descendants(tree)].filter(
    (node): node is ts.Identifier =>
      ts.isIdentifier(node) && locals.has(node.text) && !isBindingOrPropertyName(node),
  );
  const isDirectCall = (use: ts.Identifier): boolean => {
    const outer = outermostWrapper(use);
    return ts.isCallExpression(outer.parent) && outer.parent.expression === outer;
  };
  const indirect = uses
    .filter((use) => !isDirectCall(use))
    .map((use) =>
      report(
        `"${HTTP_INTEGRATION}" is used without being called directly (an alias or a reference)`,
        lineOf(tree, use),
      ),
    );
  const second = uses.filter(isDirectCall)[1];
  return second === undefined
    ? indirect
    : [
        ...indirect,
        report(
          `a second "${HTTP_INTEGRATION}" call; exactly one is allowed (S3, T7)`,
          lineOf(tree, second),
        ),
      ];
}
