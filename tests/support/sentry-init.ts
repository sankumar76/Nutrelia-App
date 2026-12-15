import { posix } from "node:path";
import ts from "typescript";
import {
  descendants,
  isBindingOrPropertyName,
  lineOf,
  outermostWrapper,
  skipWrappers,
  type ModuleReference,
  type SentryImports,
} from "./sentry-source";

// Finding Sentry's `init` in a syntax tree (rule T4 of the Sentry contract tripwire). A call is
// recognised through parentheses and `!`; every other way of holding `init` (an alias, `.call`,
// a comma expression, a re-export, an argument) is reported as an indirect use. Test-only code.

const INIT = "init";
const SCRIPT_EXTENSION = /\.(c|m)?(t|j)sx?$/;

function isNamespaceExpression(expression: ts.Expression, imports: SentryImports): boolean {
  const node = skipWrappers(expression);
  return ts.isIdentifier(node) && imports.namespaces.has(node.text);
}

/** `Sentry.init` and `Sentry["init"]` (also through parentheses on the namespace). */
function isNamespaceInit(node: ts.Node, imports: SentryImports): boolean {
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text === INIT && isNamespaceExpression(node.expression, imports);
  }
  return (
    ts.isElementAccessExpression(node) &&
    ts.isStringLiteralLike(node.argumentExpression) &&
    node.argumentExpression.text === INIT &&
    isNamespaceExpression(node.expression, imports)
  );
}

function initLocalNames(imports: SentryImports): ReadonlySet<string> {
  return new Set(imports.named.filter((name) => name.imported === INIT).map((name) => name.local));
}

function isInitCallee(callee: ts.Expression, imports: SentryImports): boolean {
  const node = skipWrappers(callee);
  return ts.isIdentifier(node)
    ? initLocalNames(imports).has(node.text)
    : isNamespaceInit(node, imports);
}

/** Every call of Sentry's `init`: `init(…)`, `init as other`, `Sentry.init(…)`, `(Sentry["init"])!(…)`. */
export function initCalls(sourceFile: ts.SourceFile, imports: SentryImports): ts.CallExpression[] {
  return [...descendants(sourceFile)]
    .filter(ts.isCallExpression)
    .filter((call) => isInitCallee(call.expression, imports));
}

/** An export specifier names a value in `propertyName` when it renames, else in `name`. */
function isExportedAlias(identifier: ts.Identifier): boolean {
  const parent = identifier.parent;
  return (
    ts.isExportSpecifier(parent) && parent.propertyName !== undefined && parent.name === identifier
  );
}

function isInitIdentifier(node: ts.Node, locals: ReadonlySet<string>): node is ts.Identifier {
  return (
    ts.isIdentifier(node) &&
    locals.has(node.text) &&
    !isBindingOrPropertyName(node) &&
    !isExportedAlias(node)
  );
}

function isDirectCallee(reference: ts.Node): boolean {
  const outer = outermostWrapper(reference);
  const parent = outer.parent;
  return ts.isCallExpression(parent) && parent.expression === outer;
}

/** Where `init` is held but not called straight away: an alias, `.call`, `export { init }`, … */
export function indirectInitUses(sourceFile: ts.SourceFile, imports: SentryImports): number[] {
  const locals = initLocalNames(imports);
  return [...descendants(sourceFile)]
    .filter((node) => isInitIdentifier(node, locals) || isNamespaceInit(node, imports))
    .filter((node) => !isDirectCallee(node))
    .map((node) => lineOf(sourceFile, node));
}

/** The file a specifier points to, as a repository path without extension; undefined for packages. */
function resolvedPath(importerPath: string, specifier: string): string | undefined {
  const target = specifier.startsWith("@/")
    ? posix.join("src", specifier.slice(2))
    : specifier.startsWith(".")
      ? posix.join(posix.dirname(importerPath), specifier)
      : undefined;
  return target?.replace(SCRIPT_EXTENSION, "");
}

/** The lines on which `importerPath` references `targetPath` (extension ignored) by any kind of import. */
export function referenceLinesTo(
  importerPath: string,
  tree: ts.SourceFile,
  references: ReadonlyArray<ModuleReference>,
  targetPath: string,
): number[] {
  const wanted = targetPath.replace(SCRIPT_EXTENSION, "");
  return references
    .filter((reference) => resolvedPath(importerPath, reference.module) === wanted)
    .map((reference) => lineOf(tree, reference.node));
}
