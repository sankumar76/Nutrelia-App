import ts from "typescript";

// Source-reading helpers for the Sentry contract tripwire (tests/support/sentry-contract.ts).
// Everything here reads the TypeScript syntax tree, not text, so comments and string literals
// can neither hide a Sentry call nor fake one (NUT-19 QLT-03, SEC-05). Test-only code.

export interface SourceFile {
  readonly path: string;
  readonly source: string;
}

/** A module specifier that belongs to Sentry: `@sentry/*` or `@sentry-internal/*`. */
export const SENTRY_MODULE = /^@sentry(-internal)?\//;

const JAVASCRIPT_KINDS = new Map([
  [".tsx", ts.ScriptKind.TSX],
  [".jsx", ts.ScriptKind.JSX],
  [".js", ts.ScriptKind.JS],
  [".mjs", ts.ScriptKind.JS],
  [".cjs", ts.ScriptKind.JS],
]);

/** Parses one file with the script kind its extension implies. */
export function parseSource(file: SourceFile): ts.SourceFile {
  const extension = file.path.slice(file.path.lastIndexOf("."));
  return ts.createSourceFile(
    file.path,
    file.source,
    ts.ScriptTarget.Latest,
    true,
    JAVASCRIPT_KINDS.get(extension) ?? ts.ScriptKind.TS,
  );
}

/** The 1-based line on which `node` starts. */
export function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

/** Every node below `root` (not `root` itself), depth first. Comments are not nodes. */
export function* descendants(root: ts.Node): Generator<ts.Node> {
  const children: ts.Node[] = [];
  ts.forEachChild(root, (child) => {
    children.push(child);
  });
  for (const child of children) {
    yield child;
    yield* descendants(child);
  }
}

export type ReferenceKind = "import" | "re-export" | "require" | "dynamic-import";

export interface ModuleReference {
  readonly node: ts.Node;
  readonly module: string;
  readonly kind: ReferenceKind;
}

function declarationReference(node: ts.Node): Omit<ModuleReference, "node"> | undefined {
  if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
    return { module: node.moduleSpecifier.text, kind: "import" };
  }
  if (
    ts.isExportDeclaration(node) &&
    node.moduleSpecifier !== undefined &&
    ts.isStringLiteral(node.moduleSpecifier)
  ) {
    return { module: node.moduleSpecifier.text, kind: "re-export" };
  }
  if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference) &&
    ts.isStringLiteralLike(node.moduleReference.expression)
  ) {
    return { module: node.moduleReference.expression.text, kind: "require" };
  }
  return undefined;
}

function callReference(node: ts.Node): Omit<ModuleReference, "node"> | undefined {
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    const literal = node.argument.literal;
    return ts.isStringLiteral(literal)
      ? { module: literal.text, kind: "dynamic-import" }
      : undefined;
  }
  if (!ts.isCallExpression(node)) return undefined;
  const [first] = node.arguments;
  if (first === undefined || !ts.isStringLiteralLike(first)) return undefined;
  if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
    return { module: first.text, kind: "dynamic-import" };
  }
  return ts.isIdentifier(node.expression) && node.expression.text === "require"
    ? { module: first.text, kind: "require" }
    : undefined;
}

/** Every import, re-export, `require` and dynamic import with a literal specifier, outside comments. */
export function moduleReferences(sourceFile: ts.SourceFile): ModuleReference[] {
  const references: ModuleReference[] = [];
  for (const node of descendants(sourceFile)) {
    const reference = declarationReference(node) ?? callReference(node);
    if (reference !== undefined) references.push({ node, ...reference });
  }
  return references;
}

const SENTRY_NAME = /^@sentry(-internal)?\/[\w.-]*(\/\S*)?$/;

/** True when `literal` is the module name of a static `import`, or one that the reference kinds already report. */
function isReportedElsewhere(literal: ts.Node): boolean {
  const parent = literal.parent;
  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) return true;
  if (ts.isExternalModuleReference(parent) || isImportTypeArgument(parent)) return true;
  return (
    ts.isCallExpression(parent) &&
    parent.arguments[0] === literal &&
    (parent.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(parent.expression) && parent.expression.text === "require"))
  );
}

function isImportTypeArgument(node: ts.Node): boolean {
  return ts.isLiteralTypeNode(node) && ts.isImportTypeNode(node.parent);
}

function isLiteralText(node: ts.Node): node is ts.StringLiteralLike | ts.TemplateLiteralToken {
  return (
    ts.isStringLiteralLike(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  );
}

export interface StrayName {
  readonly name: string;
  readonly line: number;
}

/**
 * Sentry module names written anywhere but a static `import` (SEC-01): `createRequire(url)("@sentry/x")`,
 * `module.require("@sentry/x")`, `require.call(null, "@sentry/x")`, `"@sentry/" + "nextjs"`. A name that the
 * reference kinds already report (`require`, `import()`, `export … from`) is left to them.
 */
export function strayModuleNames(sourceFile: ts.SourceFile): StrayName[] {
  return [...descendants(sourceFile)]
    .filter(isLiteralText)
    .filter((node) => SENTRY_NAME.test(node.text) && !isReportedElsewhere(node))
    .map((node) => ({ name: node.text, line: lineOf(sourceFile, node) }));
}

/** The references that name a Sentry module. */
export function sentryReferences(references: ReadonlyArray<ModuleReference>): ModuleReference[] {
  return references.filter((reference) => SENTRY_MODULE.test(reference.module));
}

/** Looks down through parentheses and `!`: `(init)` and `init!` are the same value as `init`. */
export function skipWrappers(expression: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(expression) || ts.isNonNullExpression(expression)
    ? skipWrappers(expression.expression)
    : expression;
}

/** Looks up through the same wrappers: the outermost expression that still stands for `node`. */
export function outermostWrapper(node: ts.Node): ts.Node {
  const parent = node.parent;
  return ts.isParenthesizedExpression(parent) || ts.isNonNullExpression(parent)
    ? outermostWrapper(parent)
    : node;
}

export interface ImportedName {
  readonly imported: string;
  readonly local: string;
}

export interface SentryImports {
  /** Local names that stand for the whole module: `import * as S` and a default import. */
  readonly namespaces: ReadonlySet<string>;
  readonly named: ReadonlyArray<ImportedName>;
}

/** The local names a file binds from Sentry modules with static `import` declarations. */
export function sentryImports(sourceFile: ts.SourceFile): SentryImports {
  const namespaces = new Set<string>();
  const named: ImportedName[] = [];
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) {
      continue;
    }
    const clause = statement.importClause;
    if (clause === undefined || !SENTRY_MODULE.test(statement.moduleSpecifier.text)) continue;
    if (clause.name !== undefined) namespaces.add(clause.name.text);
    const bindings = clause.namedBindings;
    if (bindings === undefined) continue;
    if (ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
    else {
      for (const element of bindings.elements) {
        named.push({
          imported: (element.propertyName ?? element.name).text,
          local: element.name.text,
        });
      }
    }
  }
  return { namespaces, named };
}

/** True when the file starts with a `"use client"` directive (it then runs in the browser). */
export function hasUseClientDirective(sourceFile: ts.SourceFile): boolean {
  for (const statement of sourceFile.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) {
      return false;
    }
    if (statement.expression.text === "use client") return true;
  }
  return false;
}

export interface NameHit {
  readonly name: string;
  readonly line: number;
}

/** Identifiers and string literals (a quoted key, `obj["name"]`) equal to one of `names`. */
export function nameHits(sourceFile: ts.SourceFile, names: ReadonlySet<string>): NameHit[] {
  const hits: NameHit[] = [];
  for (const node of descendants(sourceFile)) {
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && names.has(node.text)) {
      hits.push({ name: node.text, line: lineOf(sourceFile, node) });
    }
  }
  return hits;
}

export interface NamespaceUse {
  /** The member read from the namespace, or undefined when the namespace is used bare. */
  readonly member: string | undefined;
  readonly line: number;
}

export function isBindingOrPropertyName(identifier: ts.Identifier): boolean {
  const parent = identifier.parent;
  return (
    ts.isImportClause(parent) ||
    ts.isNamespaceImport(parent) ||
    ts.isImportSpecifier(parent) ||
    (ts.isPropertyAccessExpression(parent) && parent.name === identifier) ||
    (ts.isPropertyAssignment(parent) && parent.name === identifier) ||
    (ts.isQualifiedName(parent) && parent.right === identifier)
  );
}

function memberOf(identifier: ts.Identifier): string | undefined {
  const parent = identifier.parent;
  if (ts.isPropertyAccessExpression(parent) && parent.expression === identifier) {
    return parent.name.text;
  }
  if (ts.isQualifiedName(parent) && parent.left === identifier) return parent.right.text;
  if (
    ts.isElementAccessExpression(parent) &&
    parent.expression === identifier &&
    ts.isStringLiteralLike(parent.argumentExpression)
  ) {
    return parent.argumentExpression.text;
  }
  return undefined;
}

/** Each use of a Sentry namespace name: which member it reads, or bare (passed on, destructured). */
export function namespaceUses(
  sourceFile: ts.SourceFile,
  namespaces: ReadonlySet<string>,
): NamespaceUse[] {
  const uses: NamespaceUse[] = [];
  for (const node of descendants(sourceFile)) {
    if (!ts.isIdentifier(node) || !namespaces.has(node.text) || isBindingOrPropertyName(node)) {
      continue;
    }
    uses.push({ member: memberOf(node), line: lineOf(sourceFile, node) });
  }
  return uses;
}

/** Marks a literal the tripwire cannot evaluate (a variable, a call, a spread, a computed key). */
export const UNSUPPORTED = Symbol("unsupported");

function propertyKey(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }
  return undefined;
}

/** The properties of an object literal whose key is `name` (a quoted key counts too). */
export function propertiesNamed(
  literal: ts.ObjectLiteralExpression,
  name: string,
): ts.ObjectLiteralElementLike[] {
  return literal.properties.filter(
    (property) => property.name !== undefined && propertyKey(property.name) === name,
  );
}

/** Looks through parentheses: `({ a: 1 })` is the same literal as `{ a: 1 }`. */
export function unwrap(expression: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(expression) ? unwrap(expression.expression) : expression;
}

function objectValue(literal: ts.ObjectLiteralExpression): unknown {
  const entries: Array<[string, unknown]> = [];
  for (const property of literal.properties) {
    const key = ts.isPropertyAssignment(property) ? propertyKey(property.name) : undefined;
    if (!ts.isPropertyAssignment(property) || key === undefined) return UNSUPPORTED;
    if (entries.some(([existing]) => existing === key)) return UNSUPPORTED;
    entries.push([key, literalValue(property.initializer)]);
  }
  return entries.some(([, value]) => value === UNSUPPORTED)
    ? UNSUPPORTED
    : Object.fromEntries(entries);
}

/** The value of a literal made of booleans, numbers, strings, arrays and objects, else UNSUPPORTED. */
export function literalValue(expression: ts.Expression): unknown {
  const node = unwrap(expression);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isObjectLiteralExpression(node)) return objectValue(node);
  if (ts.isArrayLiteralExpression(node)) {
    const items = node.elements.map(literalValue);
    return items.includes(UNSUPPORTED) ? UNSUPPORTED : items;
  }
  return UNSUPPORTED;
}
