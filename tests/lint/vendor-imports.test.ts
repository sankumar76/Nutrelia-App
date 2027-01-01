import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createLintProbe,
  LINT_TEST_TIMEOUT_MS,
  LINT_WARM_UP_TIMEOUT_MS,
  type LintProbe,
} from "./eslint-probe";

// Guard for the single-entry-point imports: `sonner` only through `ui/sonner.tsx`, `cn` and
// `cn/config` only through `lib/utils.ts`, `zod` only through `lib/zod-config.ts` (architecture
// sections 8 and 10; NUT-14 QLT-05, SEC-01; NUT-17).

const RESTRICTED = "no-restricted-imports";

vi.setConfig({ testTimeout: LINT_TEST_TIMEOUT_MS });

let rulesReported: LintProbe["rulesReported"];

beforeAll(async () => {
  ({ rulesReported } = await createLintProbe());
}, LINT_WARM_UP_TIMEOUT_MS);

const SONNER_IMPORT = 'import { toast } from "sonner";\nexport const notify = toast;\n';
const CN_IMPORT = 'import { cn } from "cn";\nexport const join = cn;\n';
const CN_CONFIG_IMPORT = 'import { createCn } from "cn/config";\nexport const make = createCn;\n';

describe("sonner single entry point (SEC-01 a)", () => {
  it.each([
    ["a component", "src/components/probe.tsx"],
    ["a ui component", "src/components/ui/other.tsx"],
    ["a page", "src/app/probe/page.tsx"],
    ["a lib module", "src/lib/probe.ts"],
    ["a test", "tests/probe.test.ts"],
  ])("rejects a direct import of sonner in %s", async (_name, path) => {
    expect(await rulesReported(path, SONNER_IMPORT)).toContain(RESTRICTED);
  });

  it("allows the import in src/components/ui/sonner.tsx", async () => {
    expect(await rulesReported("src/components/ui/sonner.tsx", SONNER_IMPORT)).not.toContain(
      RESTRICTED,
    );
  });

  it("does not let src/lib/utils.ts import sonner", async () => {
    expect(await rulesReported("src/lib/utils.ts", SONNER_IMPORT)).toContain(RESTRICTED);
  });
});

describe("cn single entry point (QLT-03, architecture section 10)", () => {
  it.each([
    ["a ui component", "src/components/ui/probe.tsx"],
    ["a feature component", "src/components/probe.tsx"],
    ["a lib module", "src/lib/probe.ts"],
  ])("rejects a direct import of cn and cn/config in %s", async (_name, path) => {
    expect(await rulesReported(path, CN_IMPORT)).toContain(RESTRICTED);
    expect(await rulesReported(path, CN_CONFIG_IMPORT)).toContain(RESTRICTED);
  });

  it("allows both imports in src/lib/utils.ts", async () => {
    expect(await rulesReported("src/lib/utils.ts", CN_IMPORT)).not.toContain(RESTRICTED);
    expect(await rulesReported("src/lib/utils.ts", CN_CONFIG_IMPORT)).not.toContain(RESTRICTED);
  });

  it("allows cn/engine in src/lib/utils.ts only (#47)", async () => {
    const engine = 'import { createCn } from "cn/engine";\nexport const make = createCn;\n';
    expect(await rulesReported("src/components/probe.tsx", engine)).toContain(RESTRICTED);
    expect(await rulesReported("src/lib/probe.ts", engine)).toContain(RESTRICTED);
    expect(await rulesReported("src/lib/utils.ts", engine)).not.toContain(RESTRICTED);
  });

  it("does not let src/components/ui/sonner.tsx import cn", async () => {
    expect(await rulesReported("src/components/ui/sonner.tsx", CN_IMPORT)).toContain(RESTRICTED);
  });

  it("allows the configured helper through the alias", async () => {
    const code = 'import { cn } from "@/lib/utils";\nexport const join = cn;\n';
    expect(await rulesReported("src/components/ui/probe.tsx", code)).not.toContain(RESTRICTED);
  });
});

describe("zod single entry point (architecture section 8, from NUT-17)", () => {
  const ZOD_IMPORT = 'import { z } from "zod";\nexport const schema = z.string();\n';
  const ZOD_SUBPATH_IMPORT =
    'import { toJSONSchema } from "zod/v4";\nexport const convert = toJSONSchema;\n';

  it.each([
    ["a component", "src/components/probe.tsx"],
    ["a server module", "src/server/probe.ts"],
    ["a contract", "src/lib/contracts/probe.ts"],
    ["the env schema", "src/server/config/env-schema.ts"],
    ["a script", "scripts/probe.ts"],
    ["a seed file", "prisma/seed/probe.ts"],
    ["a test", "tests/probe.test.ts"],
  ])("rejects a direct import of zod and zod/* in %s", async (_name, path) => {
    expect(await rulesReported(path, ZOD_IMPORT)).toContain(RESTRICTED);
    expect(await rulesReported(path, ZOD_SUBPATH_IMPORT)).toContain(RESTRICTED);
  });

  it("allows the package in src/lib/zod-config.ts and src/lib/zod-surface.ts only", async () => {
    expect(await rulesReported("src/lib/zod-config.ts", ZOD_IMPORT)).not.toContain(RESTRICTED);
    expect(await rulesReported("src/lib/zod-surface.ts", ZOD_IMPORT)).not.toContain(RESTRICTED);
    expect(await rulesReported("src/lib/zod-form-resolver.ts", ZOD_IMPORT)).toContain(RESTRICTED);
  });

  it("allows the re-export through the alias and through the relative .ts path", async () => {
    const alias = 'import { z } from "@/lib/zod-config";\nexport const schema = z.string();\n';
    const relative =
      'import { z } from "../../lib/zod-config.ts";\nexport const schema = z.string();\n';
    // Not under src/components: client code may not import it (tests/lint/client-zod-free.test.ts).
    expect(await rulesReported("src/server/probe.ts", alias)).not.toContain(RESTRICTED);
    expect(await rulesReported("src/server/config/probe.ts", relative)).not.toContain(RESTRICTED);
  });

  it("keeps the other single entry points in force inside zod-config.ts", async () => {
    expect(await rulesReported("src/lib/zod-config.ts", SONNER_IMPORT)).toContain(RESTRICTED);
  });
});
