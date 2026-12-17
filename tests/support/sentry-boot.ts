import ts from "typescript";
import {
  BOOT_MODULES,
  INIT_FILE,
  NODE_BOOT_CANDIDATE,
  REASON,
  RULE,
  T4_V1021,
  formatProblem,
  withReason,
  type ScannedFile,
} from "./sentry-contract-core";
import { envCheckProblem } from "./sentry-boot-env";
import { guardedForNode } from "./sentry-boot-guard";
import { processProblems } from "./sentry-boot-process";
import { referencesTo } from "./sentry-init";
import { lineOf, type ModuleReference } from "./sentry-source";

// Rule T4, the part about how the init file is reached (architecture section 8 "Sentry contract", S2
// and S6): by the one boot module, through a dynamic `import()` inside the boot function, after the
// runtime guard (sentry-boot-guard.ts) and the environment check (sentry-boot-env.ts). A static import
// runs `init` at module load, before the S6 check can refuse a hostile environment. Test-only code.

const BOOT_FUNCTION = "register";

function functionName(fn: ts.Node): string | undefined {
  if (ts.isFunctionDeclaration(fn)) return fn.name?.text;
  const holder = fn.parent;
  return ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name)
    ? holder.name.text
    : undefined;
}

function insideCatch(node: ts.Node, fn: ts.Node): boolean {
  const found = ts.findAncestor(node, (item) => item === fn || ts.isCatchClause(item));
  return found !== undefined && found !== fn;
}

/** Why `reference`, in the boot module, is not an acceptable way to reach the init file; undefined when it is. */
function badReference(reference: ModuleReference): string | undefined {
  if (reference.kind !== "dynamic-import") {
    return withReason(
      REASON.static,
      "a static import, re-export or require runs init at module load, before the environment check; use a dynamic import() inside the boot function",
    );
  }
  const fn = ts.findAncestor(reference.node.parent, ts.isFunctionLike);
  if (fn === undefined) {
    return withReason(REASON.placement, "the dynamic import() must be inside the boot function");
  }
  if (insideCatch(reference.node, fn)) {
    return withReason(REASON.placement, "the dynamic import() must not be in a catch clause");
  }
  if (functionName(fn) !== BOOT_FUNCTION) {
    return withReason(REASON.placement, `the dynamic import() must be inside ${BOOT_FUNCTION}()`);
  }
  if (!guardedForNode(reference.node, fn)) {
    return withReason(
      REASON.guard,
      `the dynamic import() must be guarded for the Node.js runtime: inside if (process.env.NEXT_RUNTIME === "nodejs") { ... }, or after if (process.env.NEXT_RUNTIME !== "nodejs") return; directly in the body of ${BOOT_FUNCTION}(); any other shape fails (${T4_V1021}, Runtime guard shapes)`,
    );
  }
  return envCheckProblem(reference.node, fn);
}

/** Why a module that is not a boot module may not reach the init file. */
function notBootModule(path: string): string {
  const only = `${INIT_FILE} may be imported only by ${BOOT_MODULES.join(" or ")}`;
  return withReason(
    REASON.notBoot,
    path === NODE_BOOT_CANDIDATE
      ? `${only}; ${path} is not a boot module until the PR that creates it adds its own checks (${T4_V1021}, SEC-R2-02)`
      : only,
  );
}

/**
 * T4: only the boot module reaches the init file, and in the right way. A boot module that binds the name
 * `process` fails on that alone, first (v1.0.23, C83 (2)): its guard and its `process.exit(...)` prove nothing.
 */
export function importerProblems(scanned: ReadonlyArray<ScannedFile>): string[] {
  return scanned.flatMap((entry) => {
    const path = entry.file.path;
    const references = referencesTo(path, entry.modules, INIT_FILE);
    const isBootModule = BOOT_MODULES.includes(path);
    const bindingProblems =
      isBootModule && references.length > 0 ? processProblems(path, entry.tree) : [];
    if (bindingProblems.length > 0) return bindingProblems;
    return references.flatMap((reference) => {
      const line = lineOf(entry.tree, reference.node);
      const reason = isBootModule ? badReference(reference) : notBootModule(path);
      return reason === undefined ? [] : [formatProblem(RULE.init, path, reason, line)];
    });
  });
}
