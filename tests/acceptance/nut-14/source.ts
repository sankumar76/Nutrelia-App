// Helper for source-level checks: TypeScript or TSX text without comments, so a rule that looks
// for code (an import, a component name) is not fooled by a sentence that mentions it.

export function stripCodeComments(source: string): string {
  return source.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/(^|[^:])\/\/.*$/gm, "$1");
}
