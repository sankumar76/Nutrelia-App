import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createLintProbe,
  LINT_TEST_TIMEOUT_MS,
  LINT_WARM_UP_TIMEOUT_MS,
  type LintProbe,
} from "./eslint-probe";

// Guard for the two single-entry-point imports (architecture sections 8 and 10, NUT-14 QLT-05 and
// SEC-01): `sonner` only through `ui/sonner.tsx`, `cn` and `cn/config` only through `lib/utils.ts`.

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

  it("does not let src/components/ui/sonner.tsx import cn", async () => {
    expect(await rulesReported("src/components/ui/sonner.tsx", CN_IMPORT)).toContain(RESTRICTED);
  });

  it("allows the configured helper through the alias", async () => {
    const code = 'import { cn } from "@/lib/utils";\nexport const join = cn;\n';
    expect(await rulesReported("src/components/ui/probe.tsx", code)).not.toContain(RESTRICTED);
  });
});
